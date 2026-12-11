FROM node:22-bookworm-slim AS build

WORKDIR /repo
COPY package.json ./
COPY client/package.json client/package-lock.json ./client/

WORKDIR /repo/client
RUN npm ci
COPY client/ ./
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY infra/certs/cert.pem /certs/cert.pem
COPY infra/certs/key.pem /certs/key.pem
COPY --from=build /repo/client/dist /usr/share/nginx/html
EXPOSE 80 443
