FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg fonts-noto-core fonts-liberation ca-certificates && rm -rf /var/lib/apt/lists/* && mkdir -p /data && chown node:node /data
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY backend backend
COPY frontend frontend
COPY portal portal
USER node
ENV NODE_ENV=production HOST=0.0.0.0 DATA_DIR=/data PORT=3000
CMD ["node","backend/platform.js"]
