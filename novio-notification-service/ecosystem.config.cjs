const isProduction = process.env.NODE_ENV === "production";

module.exports = {
  apps: [
    {
      name: "novio-notification-server",
      script: isProduction ? "./bin/server.js" : "./build/bin/server.js",
      watch: false,
      ignore_watch: ["node_modules", "logs", ".git", ".data"],
      instances: "1",
      exec_mode: "cluster",
      max_memory_restart: "1000M",
      merge_logs: true,
    },
    {
      name: "novio-notification-consumer",
      script: isProduction ? "./consumer.js" : "./build/consumer.js",
      out_file: "./logs/consumer.log",
      error_file: "./logs/consumer-errors.log",
      watch: false,
      ignore_watch: ["node_modules", "logs", ".git", ".data"],
      instances: "1",
      exec_mode: "cluster",
      max_memory_restart: "900M",
      merge_logs: true,
    },
  ],
};
