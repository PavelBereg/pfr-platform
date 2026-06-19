FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json

RUN npm install

COPY apps/web ./apps/web

RUN npm run build --workspace @dpo/web

FROM node:20-alpine AS runner

WORKDIR /app/apps/web
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/tsconfig.base.json ./tsconfig.base.json
COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/apps/web ./

EXPOSE 3000

CMD ["node", "./scripts/run-standalone.mjs"]
