const isProduction = process.env.NODE_ENV === 'production';

module.exports = {
  apps: [
    {
      name: 'novio-api',
      script: './build/server.js',
      out_file: './logs/app.log',
      node_args: isProduction ? '-r newrelic' : '',
      error_file: './logs/app-errors.log',
      watch: false,
      ignore_watch: ['node_modules', 'logs', '.git', '.data'],
      instances: '1',
      exec_mode: 'cluster',
      max_memory_restart: '750M',
      merge_logs: true,
    },
    {
      name: 'novio-consumer',
      script: './build/consumer.js',
      out_file: './logs/consumer.log',
      error_file: './logs/consumer-errors.log',
      watch: false,
      ignore_watch: ['node_modules', 'logs', '.git', '.data'],
      instances: '1',
      exec_mode: 'cluster',
      max_memory_restart: '3000M',
      merge_logs: true,
    },
  ],
};
