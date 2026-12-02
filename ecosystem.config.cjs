module.exports = {
  apps: [
    {
      name: 'whatsapp-bot-api',
      script: 'src/server.js',
      instances: 1, // whatsapp-web.js LocalAuth requiere instancia única por sesión
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '900M',
      kill_timeout: 12000,
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
        WHATSAPP_TRANSPORT: 'whatsapp',
        PUPPETEER_HEADLESS: 'true',
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
