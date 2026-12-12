const { connectDB, disconnectDB } = require('../config/db');
const { runEvaluationSuite } = require('../services/evaluation.service');

async function main() {
  await connectDB();
  const runLiveAgent = process.argv.includes('--live');
  console.log(`[EvalCLI] Running 32-scenario evaluation suite (runLiveAgent=${runLiveAgent})...`);
  const run = await runEvaluationSuite({ executedBy: 'cli', runLiveAgent });
  console.log(JSON.stringify({ runId: run.runId, totalScenarios: run.totalScenarios, passedScenarios: run.passedScenarios, metrics: run.metrics }, null, 2));
  await disconnectDB();
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[EvalCLI] Error:', err);
    process.exit(1);
  });
