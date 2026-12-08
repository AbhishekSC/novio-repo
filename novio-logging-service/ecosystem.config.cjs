module.exports = {
  apps: [
    {
      name: 'novio-logging-service',
      script: './build/bin/server.js',
      watch: false,
      ignore_watch: ['node_modules', 'logs', '.git', '.data'],
      instances: '1',
      exec_mode: 'cluster',
      env: {
        VAULT_ENABLED: 'true',
      },
      max_memory_restart: '1000M',
      merge_logs: true,
    },
    {
      name: 'novio-logging-consumer',
      script: './build/consumer.js',
      out_file: './logs/consumer.log',
      error_file: './logs/consumer-errors.log',
      watch: false,
      ignore_watch: ['node_modules', 'logs', '.git', '.data'],
      instances: '1',
      exec_mode: 'cluster',
      env: {
        VAULT_ENABLED: 'true',
      },
      max_memory_restart: '3000M',
      merge_logs: true,
    },
  ],
}
