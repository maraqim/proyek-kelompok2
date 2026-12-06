FROM node:20-alpine

WORKDIR /app

# Install dependency dulu agar layer ter-cache
COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY server.js ./
COPY public ./public

ENV NODE_ENV=production \
    PORT=3000

# Jalankan sebagai user non-root
USER node
EXPOSE 3000

CMD ["node", "server.js"]
