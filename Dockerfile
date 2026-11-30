FROM node:24-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

EXPOSE 8000
CMD ["sh", "-c", "node src/seed.js && node src/server.js"]