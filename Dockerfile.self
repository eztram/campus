FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY index.html ./
COPY src ./src
COPY public ./public
COPY scripts/build-self.mjs ./scripts/
COPY server/core ./server/core
RUN npm run build:self

FROM node:24-alpine
WORKDIR /app
ENV HOST=0.0.0.0 PORT=3000
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY server ./server
RUN mkdir data && chown node:node data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "server/start.js"]
