# Production image: `npm run build` served as static files by Caddy (was the
# CRA dev server). REACT_APP_* values are compiled in as placeholders and
# filled from the container environment at start (docker/docker-entrypoint.sh).

FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG RUNTIME_VARS="REACT_APP_BACKEND_URL REACT_APP_FARO_URL"
RUN for name in $RUNTIME_VARS; do export "$name=__RUNTIME_${name}__"; done \
    && npm run build

FROM caddy:2.8-alpine
ARG RUNTIME_VARS="REACT_APP_BACKEND_URL REACT_APP_FARO_URL"
ENV RUNTIME_VARS=$RUNTIME_VARS
COPY --from=build /app/build /srv/build-template
COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY docker/docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
