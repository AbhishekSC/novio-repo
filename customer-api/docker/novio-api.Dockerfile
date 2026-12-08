# Use the official Node.js 20.11.0 slim image as the base image
FROM node:20.11.0-slim

RUN apt-get update && \
    apt-get install -y sudo tzdata ca-certificates curl gnupg lsb-release qpdf unzip postgresql-client unzip cron && \
    ln -fs /usr/share/zoneinfo/Asia/Kolkata /etc/localtime && \
    dpkg-reconfigure --frontend noninteractive tzdata

# Install PM2 globally
RUN npm install -g pm2
# Set the working directory inside the container
WORKDIR /usr/src/app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application code
COPY . .

# Set environment variables natively in the Docker layer so ALL prebuild scripts can read them
ENV NODE_ENV=production
ENV APP_KEY=TemporaryBuildKeyAdonisV5123456
ENV DRIVE_DISK=local

# Explicitly pass your actual config keys if config/drive.ts uses a unique name (e.g. S3_DISK, AWS_DISK, etc.)
# ENV S3_DISK=local 

# Run the build, explicitly telling TypeScript to use the container path as the root directory
RUN node ace generate:manifest && \
    node ace build
