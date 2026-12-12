const analyticsService = require('../services/analytics.service');
const reportService = require('../services/report.service');
const evaluationService = require('../services/evaluation.service');
const settingsService = require('../services/settings.service');

async function getOverview(req, res, next) {
  try {
    const data = await analyticsService.getAnalyticsOverview();
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

async function listReports(req, res, next) {
  try {
    const reports = await reportService.listReports();
    res.json({ success: true, reports });
  } catch (err) {
    next(err);
  }
}

async function getReport(req, res, next) {
  try {
    const report = await reportService.getReportById(req.params.id);
    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

async function generateReport(req, res, next) {
  try {
    const report = await reportService.generateManagementReport({
      type: req.body?.type || 'on_demand',
      generatedBy: 'manual_request',
    });
    res.status(201).json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

async function downloadReport(req, res, next) {
  try {
    const report = await reportService.getReportById(req.params.id);
    const format = req.query.format || 'md';
    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="skillbridge-report-${report._id}.json"`);
      return res.send(JSON.stringify(report, null, 2));
    }
    const md = reportService.formatReportAsMarkdown(report);
    res.setHeader('Content-Type', 'text/markdown');
    res.setHeader('Content-Disposition', `attachment; filename="skillbridge-report-${report._id}.md"`);
    res.send(md);
  } catch (err) {
    next(err);
  }
}

async function getEvalScenarios(req, res) {
  res.json({ success: true, scenarios: evaluationService.getScenariosList() });
}

async function listEvalRuns(req, res, next) {
  try {
    const runs = await evaluationService.listEvaluationRuns();
    res.json({ success: true, runs });
  } catch (err) {
    next(err);
  }
}

async function runEvalSuite(req, res, next) {
  try {
    const run = await evaluationService.runEvaluationSuite({
      executedBy: req.user?.email || 'api_user',
      runLiveAgent: Boolean(req.body?.runLiveAgent),
    });
    res.status(201).json({ success: true, run });
  } catch (err) {
    next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    const settings = await settingsService.getSettings();
    res.json({ success: true, settings });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const settings = await settingsService.updateSettings(req.body);
    res.json({ success: true, settings });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  listReports,
  getReport,
  generateReport,
  downloadReport,
  getEvalScenarios,
  listEvalRuns,
  runEvalSuite,
  getSettings,
  updateSettings,
};
