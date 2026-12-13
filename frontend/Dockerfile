# Stage 1: Build AccraPulse Shell + all 11 federated remote micro-frontends
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY design/package.json design/
COPY shell/package.json shell/
COPY overview-mf/package.json overview-mf/
COPY waste-mf/package.json waste-mf/
COPY power-mf/package.json power-mf/
COPY traffic-mf/package.json traffic-mf/
COPY borlapass-mf/package.json borlapass-mf/
COPY accramove-mf/package.json accramove-mf/
COPY myfeeder-mf/package.json myfeeder-mf/
COPY citizen-mf/package.json citizen-mf/
COPY planning-mf/package.json planning-mf/
COPY community-mf/package.json community-mf/
COPY opendata-mf/package.json opendata-mf/

RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve Shell at / and all 11 federated remotes at /remotes/<id>/
FROM nginx:1.27-alpine AS runtime
WORKDIR /usr/share/nginx/html

RUN rm -rf ./*
COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=builder /app/shell/dist/ ./
COPY --from=builder /app/overview-mf/dist/ ./remotes/overview/
COPY --from=builder /app/waste-mf/dist/ ./remotes/waste/
COPY --from=builder /app/power-mf/dist/ ./remotes/power/
COPY --from=builder /app/traffic-mf/dist/ ./remotes/traffic/
COPY --from=builder /app/borlapass-mf/dist/ ./remotes/borlapass/
COPY --from=builder /app/accramove-mf/dist/ ./remotes/accramove/
COPY --from=builder /app/myfeeder-mf/dist/ ./remotes/myfeeder/
COPY --from=builder /app/citizen-mf/dist/ ./remotes/citizen/
COPY --from=builder /app/planning-mf/dist/ ./remotes/planning/
COPY --from=builder /app/community-mf/dist/ ./remotes/community/
COPY --from=builder /app/opendata-mf/dist/ ./remotes/opendata/

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
