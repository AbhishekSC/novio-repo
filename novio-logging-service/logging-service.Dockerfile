# Use the official Node.js 24 image as the base image
FROM node:24.15.0

ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=Asia/Kolkata

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    sudo \
    tzdata \
    ca-certificates \
    curl \
    gnupg \
    lsb-release \
    qpdf \
    unzip \
    fonts-dejavu-core \
    cron && \
    ln -fs /usr/share/zoneinfo/${TZ} /etc/localtime && \
    dpkg-reconfigure --frontend noninteractive tzdata && \
    rm -rf /var/lib/apt/lists/*

# Install PM2
RUN npm install -g pm2

WORKDIR /usr/src/app

# Set ownership of the working directory to node user
RUN chown -R node:node /usr/src/app

# Copy dependency files first for caching with proper ownership
COPY --chown=node:node package*.json ./

# Install dependencies
RUN npm ci

# Copy source code with proper ownership
COPY --chown=node:node . .

# Build AdonisJS app
RUN npm run build

# Switch to non-root user
USER node

EXPOSE 3333

CMD ["pm2-runtime", "build/bin/server.js"]