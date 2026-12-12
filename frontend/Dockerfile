# Stage 1: Build AccraPulse Shell + all 7 federated remote micro-frontends
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY shell/package.json shell/
COPY overview-mf/package.json overview-mf/
COPY waste-mf/package.json waste-mf/
COPY power-mf/package.json power-mf/
COPY traffic-mf/package.json traffic-mf/
COPY borlapass-mf/package.json borlapass-mf/
COPY accramove-mf/package.json accramove-mf/
COPY myfeeder-mf/package.json myfeeder-mf/

RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve Shell at / and all 7 federated remotes at /remotes/<id>/
FROM nginx:1.27-alpine AS runtime
WORKDIR /usr/share/nginx/html

RUN rm -rf ./*

COPY --from=builder /app/shell/dist/ ./
COPY --from=builder /app/overview-mf/dist/ ./remotes/overview/
COPY --from=builder /app/waste-mf/dist/ ./remotes/waste/
COPY --from=builder /app/power-mf/dist/ ./remotes/power/
COPY --from=builder /app/traffic-mf/dist/ ./remotes/traffic/
COPY --from=builder /app/borlapass-mf/dist/ ./remotes/borlapass/
COPY --from=builder /app/accramove-mf/dist/ ./remotes/accramove/
COPY --from=builder /app/myfeeder-mf/dist/ ./remotes/myfeeder/

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
