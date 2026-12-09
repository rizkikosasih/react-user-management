FROM node:20-alpine3.21 AS builder

WORKDIR /usr/src/app
COPY package*.json ./
RUN npm ci
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
COPY . .
RUN npm run build

FROM nginx/nginx-unprivileged:1.30.9-alpine3.24

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /usr/src/app/dist /usr/share/nginx/html

USER 101
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]
