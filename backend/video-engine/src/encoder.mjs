// Codificación con ffmpeg (mismos ajustes que los vídeos originales de media/3d).
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { CONFIG } from './config.mjs';

const run = promisify(execFile);
const ff = args => run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], { maxBuffer:16 << 20 });

// frames/f000.png… → out/<id>.mp4 (H.264), .webm (VP9) y .jpg (póster: fotograma central)
export async function encode(id, framesDir, outDir){
  const src = ['-framerate', String(CONFIG.fps), '-i', path.join(framesDir, 'f%03d.png')];
  const o = ext => path.join(outDir, `${id}.${ext}`);
  await Promise.all([
    ff([...src, '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', o('mp4')]),
    ff([...src, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-crf', '42', '-b:v', '0', o('webm')]),
    ff(['-i', path.join(framesDir, `f${String(Math.floor(CONFIG.fps * CONFIG.seconds / 2)).padStart(3, '0')}.png`), '-q:v', '5', o('jpg')]),
  ]);
  return ['mp4', 'webm', 'jpg'].map(o);
}

export async function probe(file){
  const { stdout } = await run('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,width,height', '-of', 'csv=p=0', file]);
  const [w, h, n] = stdout.trim().split(',').map(Number);
  return { w, h, n };
}

// Fotogramas RGB crudos (1 de cada `step`) para medir el estilo
export async function rawFrames(file, step = 15){
  const { stdout } = await run('ffmpeg', ['-nostdin', '-v', 'error', '-i', file, '-vf', `select='not(mod(n\\,${step}))'`, '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { encoding:'buffer', maxBuffer:64 << 20 });
  return stdout;
}
