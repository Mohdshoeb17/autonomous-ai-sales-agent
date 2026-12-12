const cron = require('node-cron');
const env = require('../config/env');
const { processDueFollowUps } = require('./followup.service');
const { generateManagementReport } = require('./report.service');

let followUpJob = null;
let dailyReportJob = null;

function startCronJobs() {
  if (!env.cronEnabled) {
    console.log('[Cron] Schedulers disabled via CRON_ENABLED=false');
    return;
  }

  // Run follow-up queue processor every minute
  followUpJob = cron.schedule('* * * * *', async () => {
    try {
      const res = await processDueFollowUps();
      if (res.checked > 0) {
        console.log(
          `[Cron:FollowUp] Checked=${res.checked}, Sent=${res.sent}, SkippedOptOut=${res.skippedOptOut}, SkippedConverted=${res.skippedConverted}, Retried=${res.retried}`
        );
      }
    } catch (err) {
      console.error('[Cron:FollowUp] Error:', err.message);
    }
  });

  // Daily management report at 23:55
  dailyReportJob = cron.schedule('55 23 * * *', async () => {
    try {
      const report = await generateManagementReport({
        type: 'daily_management',
        generatedBy: 'cron_scheduler',
      });
      console.log(`[Cron:Report] Generated daily management report: ${report.title}`);
    } catch (err) {
      console.error('[Cron:Report] Error:', err.message);
    }
  });

  console.log('[Cron] Follow-up queue (* * * * *) and Daily Management Report (55 23 * * *) scheduled.');
}

function stopCronJobs() {
  if (followUpJob) followUpJob.stop();
  if (dailyReportJob) dailyReportJob.stop();
}

module.exports = { startCronJobs, stopCronJobs };
