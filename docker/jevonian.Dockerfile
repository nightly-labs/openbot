FROM node:24-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/jevonian-router
COPY docker/jevonian-router /opt/jevonian-router
COPY docker/jevonian-config /seed-config

ENV XDG_CONFIG_HOME=/data/config \
    XDG_DATA_HOME=/data/share \
    TZ=Asia/Bangkok \
    JEVONIAN_HOST=0.0.0.0 \
    JEVONIAN_PORT=8787

RUN mkdir -p /data/config/jevonian /data/share/jevonian && rm -rf /opt/jevonian-router/node_modules && ln -s /opt/jevonian-router/vendor /opt/jevonian-router/node_modules

EXPOSE 8787

CMD ["sh", "-c", "mkdir -p /data/config/jevonian && [ -f /data/config/jevonian/config.json ] || cp /seed-config/config.json /data/config/jevonian/config.json; [ -f /data/config/jevonian/credentials.json ] || cp /seed-config/credentials.json /data/config/jevonian/credentials.json; chmod 600 /data/config/jevonian/credentials.json || true; exec node /opt/jevonian-router/server.mjs"]
