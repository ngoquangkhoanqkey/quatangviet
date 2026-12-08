module.exports = {
  apps: [{
    name: 'givana',
    script: './server.js',
    instances: 1,
    exec_mode: 'fork',
    env: { NODE_ENV: 'production' },
    autorestart: true,
    max_memory_restart: '500M',
    kill_timeout: 8000,
    time: true
  }]
};
