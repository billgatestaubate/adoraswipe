FROM node:24-slim
WORKDIR /app
# Navegador do agente de ofertas
RUN apt-get update && apt-get install -y --no-install-recommends chromium && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production DATA_DIR=/dados CHROME_CAMINHO=/usr/bin/chromium
VOLUME /dados
EXPOSE 3210
CMD ["npm", "start"]
