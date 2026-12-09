# Motor de vídeo de Grego Personal Coach en un contenedor (Chromium + ffmpeg + Node).
# Construir desde la RAÍZ del repositorio (necesita js/ para el banco de pruebas y media/3d para publicar):
#   docker build -f backend/video-engine/Dockerfile -t grego-video-engine .
#   docker run --rm -p 8790:8790 -e ENGINE_TOKEN=$(openssl rand -hex 16) \
#     -v "$PWD/media/3d:/app/media/3d" grego-video-engine
# La versión de la imagen debe coincidir con la de Playwright que se instala abajo.
FROM mcr.microsoft.com/playwright:v1.63.0-noble
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend/video-engine
COPY backend/video-engine/package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm install --no-save playwright@1.63.0
COPY backend/video-engine/ ./
COPY js/ /app/js/
ENV HOST=0.0.0.0 PORT=8790 CHROMIUM_PATH=
# Sin root dentro del contenedor (el volumen de media/3d debe poder escribirlo el usuario pwuser)
RUN mkdir -p out .cache /app/media/3d && chown -R pwuser /app
USER pwuser
EXPOSE 8790
CMD ["node", "cli.mjs", "serve"]
