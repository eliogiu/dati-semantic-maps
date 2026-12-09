FROM node:lts-alpine AS builder
WORKDIR /build
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

FROM nginxinc/nginx-unprivileged:alpine
RUN rm -rf /usr/share/nginx/html/*
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY src/ /usr/share/nginx/html/
COPY --from=builder /build/node_modules/bootstrap/dist/ /usr/share/nginx/html/vendor/bootstrap/
COPY --from=builder /build/node_modules/@triply/yasgui/build/ /usr/share/nginx/html/vendor/yasgui/
EXPOSE 8080
