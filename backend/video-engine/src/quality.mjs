// Controles de calidad de un vídeo: formato (480×480, 90 fotogramas) y estilo igual a los originales.
// Los rangos de estilo se midieron en los 103 vídeos originales de media/3d (cubren ~96 % de ellos):
//  ext: lo que ocupa el contenido (cuerpo, equipo de mano y sombra, sumando 6 fotogramas)
//  cy, cx: centro del contenido · skin: brillo del maniquí · dark: tono del equipo negro
// Recalibrar: node tools/check-previews.mjs --style-report
import { CONFIG, FRAMES } from './config.mjs';
import { probe, rawFrames } from './encoder.mjs';

export const STYLE = { ext:[0.59, 0.86], cy:[0.44, 0.56], cx:[0.43, 0.61], skin:[193, 204], dark:[7, 55] };

export function styleOfBuffer(buf, size = CONFIG.size){
  const N = size * size, frames = buf.length / (N * 3), bg = [buf[0], buf[1], buf[2]];
  let x0 = size, x1 = 0, y0 = size, y1 = 0, skin = 0, ns = 0, dark = 0, nd = 0;
  const light = new Uint8Array(N);
  for(let k = 0; k < frames; k++){
    for(let i = 0; i < N; i++){
      const o = (k * N + i) * 3, r = buf[o], g = buf[o + 1], b = buf[o + 2];
      const d = Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]), lum = (r + g + b) / 3;
      light[i] = d > 30 && lum > 150 ? 1 : 0;
      if(d <= 30) continue;
      if(lum > 170 && Math.abs(r - b) <= 2){ skin += lum; ns++; }      // maniquí (gris neutro); suelo y sombra son cálidos
      else if(lum < 70){ dark += lum; nd++; }
    }
    // encuadre: solo zonas claras macizas (descarta bordes suavizados de rieles y columnas)
    for(let y = 1; y < size - 1; y++) for(let x = 1; x < size - 1; x++){
      const i = y * size + x;
      if(light[i] && light[i - 1] && light[i + 1] && light[i - size] && light[i + size]){ if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
    }
  }
  return { ext:Math.max(x1 - x0, y1 - y0) / size, cy:(y0 + y1) / (2 * size), cx:(x0 + x1) / (2 * size), skin:ns ? skin / ns : 0, dark:nd > 500 ? dark / nd : null };
}

export async function styleOf(mp4){ return styleOfBuffer(await rawFrames(mp4)); }

export function styleProblems(s){
  return Object.entries(STYLE).filter(([k, [a, b]]) => s[k] != null && (s[k] < a || s[k] > b))
    .map(([k, [a, b]]) => `${k}=${s[k].toFixed(2)} (esperado ${a}-${b})`);
}

// Todos los controles de un vídeo ya codificado
export async function checkVideo(id, files){
  const problems = [];
  for(const f of files.filter(f => /\.(mp4|webm)$/.test(f))){
    const { w, h, n } = await probe(f);
    if(w !== CONFIG.size || h !== CONFIG.size || n !== FRAMES) problems.push(`${f.split('/').pop()}: ${w}×${h}, ${n} fotogramas (se esperan ${CONFIG.size}×${CONFIG.size} y ${FRAMES})`);
  }
  const style = await styleOf(files.find(f => f.endsWith('.mp4')));
  problems.push(...styleProblems(style).map(p => `estilo distinto a los originales: ${p}`));
  return { id, style, problems };
}
