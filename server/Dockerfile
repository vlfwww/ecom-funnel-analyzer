FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends fonts-dejavu-core \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /repo
COPY package.json ./
COPY server/package.json server/package-lock.json ./server/
COPY tracker/package.json tracker/package-lock.json ./tracker/
COPY tracker/src ./tracker/src
COPY tracker/scripts ./tracker/scripts

WORKDIR /repo/tracker
RUN npm ci && npm run build && rm -rf node_modules

WORKDIR /repo/server
RUN npm ci --omit=dev
COPY server/ ./

COPY server/docker-entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh && chmod +x /entrypoint.sh

ENV NODE_ENV=production
EXPOSE 5000
ENTRYPOINT ["/entrypoint.sh"]
CMD ["api"]
