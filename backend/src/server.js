const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');
const { startCronJobs } = require('./services/cron.service');

let cronStarted = false;

async function connectWithRetry() {
  try {
    await connectDB();
    app.locals.lastDbError = null;
    if (!cronStarted) {
      startCronJobs();
      cronStarted = true;
    }
  } catch (err) {
    app.locals.lastDbError = err.message;
    console.error(`[DB] Connection failed: ${err.message}. Retrying in 10s...`);
    setTimeout(connectWithRetry, 10000);
  }
}

function startServer() {
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[Server] SkillBridge AI Backend listening on port ${env.port}`);
    connectWithRetry();
  });
}

startServer();
