FROM node:22-bookworm-slim

WORKDIR /app
COPY ai-service/package.json ai-service/package-lock.json ./
RUN npm ci --omit=dev
COPY ai-service/src ./src

ENV PORT=5002
EXPOSE 5002
CMD ["npm", "start"]
