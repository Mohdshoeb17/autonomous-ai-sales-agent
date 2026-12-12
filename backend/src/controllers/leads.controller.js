const leadService = require('../services/lead.service');
const { evaluateLeadQualification } = require('../services/qualification.service');

async function list(req, res, next) {
  try {
    const data = await leadService.listLeads(req.query);
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const data = await leadService.getLeadById(req.params.id);
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const lead = await leadService.createLead(req.body);
    res.status(201).json({ success: true, lead });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const lead = await leadService.updateLead(req.params.id, req.body);
    res.json({ success: true, lead });
  } catch (err) {
    next(err);
  }
}

async function qualify(req, res, next) {
  try {
    const qualification = await evaluateLeadQualification(req.params.id);
    res.json({ success: true, qualification });
  } catch (err) {
    next(err);
  }
}

async function addNote(req, res, next) {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ success: false, message: 'Note content is required' });
    const lead = await leadService.addLeadNote(req.params.id, content, req.user?.name || 'Sales Rep', req.user?._id);
    res.json({ success: true, lead });
  } catch (err) {
    next(err);
  }
}

async function optOut(req, res, next) {
  try {
    const result = await leadService.optOutLead(req.params.id, req.body?.reason);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function exportCsv(req, res, next) {
  try {
    const csv = await leadService.exportLeadsCsv(req.query);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="skillbridge-leads.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getOne, create, update, qualify, addNote, optOut, exportCsv };
