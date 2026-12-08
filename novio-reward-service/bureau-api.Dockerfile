# Use the official Node.js 24 image as the base image
FROM node:24.15.0

ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=Asia/Kolkata

RUN apt-get update && \
    apt-get install -y \
    sudo \
    tzdata \
    ca-certificates \
    curl \
    gnupg \
    lsb-release \
    qpdf \
    postgresql-client \
    unzip \
    fonts-dejavu-core \
    cron && \
    ln -fs /usr/share/zoneinfo/${TZ} /etc/localtime && \
    dpkg-reconfigure --frontend noninteractive tzdata && \
    rm -rf /var/lib/apt/lists/*

# Install PM2
RUN npm install -g pm2

WORKDIR /usr/src/app

# Copy dependency files first for caching
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build AdonisJS app
RUN npm run build

EXPOSE 3333

CMD ["pm2-runtime", "ecosystem.config.cjs"]