FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY core core
COPY host host
COPY engine engine
COPY packs packs
COPY render render
COPY assets assets
COPY tools tools
COPY server server
COPY content content
ARG GAME=cards
RUN node tools/cli.js build content/examples/${GAME}.json dist/game && mkdir -p /data && chown node:node /data
USER node
ENV PORT=4180 WAYSTONE_BIND=0.0.0.0 WAYSTONE_DB=/data/rooms.sqlite
VOLUME ["/data"]
EXPOSE 4180
CMD ["node","server/serve.js","dist/game"]
