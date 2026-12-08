# ==========================================
# STAGE 1: Build & Dependencies
# ==========================================
FROM node:24.19.0 AS builder

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build

RUN npm prune --production


# ==========================================
# STAGE 2: Lightweight Production Runtime
# ==========================================
FROM node:24.19.0-slim AS runner

ENV NODE_ENV=production
ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=Asia/Kolkata

# Install only necessary system runtime utilities
RUN apt update && \
    apt install -y --no-install-recommends \
    tzdata \
    ca-certificates \
    qpdf \
    postgresql-client \
    cron && \
    ln -fs /usr/share/zoneinfo/${TZ} /etc/localtime && \
    dpkg-reconfigure --frontend noninteractive tzdata && \
    rm -rf /var/lib/apt/lists/*

RUN npm install -g pm2 && npm cache clean --force

WORKDIR /usr/src/app

COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/build ./build
COPY --from=builder /usr/src/app/package*.json ./
COPY --from=builder /usr/src/app/crons.sh ./build
COPY --from=builder /usr/src/app/crons ./build

WORKDIR /usr/src/app/build

EXPOSE 3340