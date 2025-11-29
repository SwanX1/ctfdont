FROM oven/bun:alpine AS base

FROM base AS build

WORKDIR /app

COPY . .

RUN bun install
RUN bun --bun run build

FROM base AS prod
WORKDIR /app

COPY --from=build /app/build ./build
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules

EXPOSE 3000

CMD ["bun", "--bun", "./build/index.js"]