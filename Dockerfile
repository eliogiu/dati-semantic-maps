FROM node:lts-alpine AS builder
WORKDIR /build
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

FROM nginxinc/nginx-unprivileged:alpine
USER root
RUN rm -rf /usr/share/nginx/html/* && \
    mkdir -p /usr/share/nginx/html/vendor/bootstrap \
             /usr/share/nginx/html/vendor/yasgui \
             /usr/share/nginx/configs && \
    chown -R nginx:nginx /usr/share/nginx/html /usr/share/nginx/configs

COPY --chown=nginx:nginx nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --chown=nginx:nginx src/ /usr/share/nginx/html/
COPY --from=builder --chown=nginx:nginx /build/node_modules/bootstrap/dist/ /usr/share/nginx/html/vendor/bootstrap/
COPY --from=builder --chown=nginx:nginx /build/node_modules/@triply/yasgui/build/ /usr/share/nginx/html/vendor/yasgui/

USER nginx
EXPOSE 8080
