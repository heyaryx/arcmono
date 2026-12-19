# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV ARCMONO_AUTH=off
ENV ARCMONO_STORAGE=json
RUN npx prisma generate && npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app

LABEL org.opencontainers.image.source="https://github.com/heyaryx/arcmono"
LABEL org.opencontainers.image.description="Arcmono AI Voice Studio (zero-auth, zero-DB standalone web app)"
LABEL org.opencontainers.image.licenses="MIT"

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME=0.0.0.0
ENV ARCMONO_AUTH=off
ENV ARCMONO_STORAGE=json
ENV DATA_DIR=/app/data

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma

RUN mkdir -p /app/data

EXPOSE 3001
VOLUME ["/app/data"]

CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3001"]
