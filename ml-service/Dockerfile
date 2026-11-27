FROM node:22-bookworm-slim

WORKDIR /repo/ml-service
COPY ml-service/package.json ml-service/package-lock.json ./
RUN npm ci --ignore-scripts
COPY ml-service/ ./

COPY ml-service/docker-entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh && chmod +x /entrypoint.sh

ENV PORT=5001
ENV ML_BIND_HOST=0.0.0.0
EXPOSE 5001
ENTRYPOINT ["/entrypoint.sh"]
