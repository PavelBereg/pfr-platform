FROM node:20-bookworm-slim AS builder

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates python3 python3-docx python3-pip \
  && python3 -m pip install --no-cache-dir --break-system-packages pymupdf==1.26.1 \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

RUN npm install

COPY apps/api ./apps/api

RUN npm run prisma:generate --workspace @dpo/api
RUN npm run build --workspace @dpo/api

FROM node:20-bookworm-slim AS runner

WORKDIR /app
ENV NODE_ENV=production

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates python3 python3-docx python3-pip \
  && python3 -m pip install --no-cache-dir --break-system-packages pymupdf==1.26.1 \
  && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/tsconfig.base.json ./tsconfig.base.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api ./apps/api

EXPOSE 4000

CMD ["sh", "-c", "npm run prisma:generate --workspace @dpo/api && npm run db:push --workspace @dpo/api && npm run seed --workspace @dpo/api && npm run start --workspace @dpo/api"]
