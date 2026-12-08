FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev
COPY miner ./miner
EXPOSE 8787
ENV MINER_PORT=8787
CMD ["node", "miner/src/server.mjs"]
