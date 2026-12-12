const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');
const { startCronJobs } = require('./services/cron.service');

async function startServer() {
  try {
    await connectDB();
    startCronJobs();
    app.listen(env.port, () => {
      console.log(`[Server] SkillBridge AI Backend listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  }
}

startServer();
