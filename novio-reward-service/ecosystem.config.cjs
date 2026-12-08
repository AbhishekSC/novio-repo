module.exports = {
  apps: [
    {
      name: 'reward-service-api',
      script: './build/bin/server.js',
      instances: 1,
      exec_mode: 'fork',
      node_args: '--import=./build/register.js',
    },
    {
      name: 'reward-service-consumer',
      script: './build/consumer.js',
      instances: 1,
      exec_mode: 'fork',
      node_args: '--import=./build/register.js',
    },
  ],
};
