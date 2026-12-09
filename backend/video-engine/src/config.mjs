// Configuración del motor de vídeo. Todo se puede cambiar con variables de entorno.
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

export const ENGINE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = path.resolve(ENGINE_DIR, '../..');

export const CONFIG = {
  // Versión del motor: forma parte del hash de cada vídeo. Súbela si cambias algo que altere TODOS los vídeos
  // (resolución, códec, iluminación global…) para que «build changed» los regenere.
  engineVersion: 3,
  studioDir: path.join(ENGINE_DIR, 'studio'),          // maniquí (rig.js) y coreografías (ex.js, ex_gym.js)
  mediaDir: process.env.MEDIA_DIR || path.join(REPO_ROOT, 'media/3d'),   // destino al publicar
  workDir: process.env.WORK_DIR || path.join(ENGINE_DIR, 'out'),         // fotogramas y vídeos intermedios
  cacheDir: process.env.CACHE_DIR || path.join(ENGINE_DIR, '.cache'),    // modelo de MediaPipe (banco de pruebas)
  chromium: process.env.CHROMIUM_PATH || (process.env.PLAYWRIGHT_BROWSERS_PATH ? undefined : '/opt/pw-browsers/chromium'),
  size: 480, fps: 30, seconds: 3,                      // 480×480, 3 s en bucle, 30 fps (como los originales)
  pages: Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2))),     // renders en paralelo
  encoders: Math.max(1, Math.min(4, os.cpus().length - 1)),              // ffmpeg en paralelo
  port: +(process.env.PORT || 8790),
  host: process.env.HOST || '127.0.0.1',               // solo local salvo que se pida otra cosa
  token: process.env.ENGINE_TOKEN || '',               // obligatorio si HOST no es local (ver api.mjs)
};
export const FRAMES = CONFIG.fps * CONFIG.seconds;
