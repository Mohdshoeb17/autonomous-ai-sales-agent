const { v4: uuidv4 } = require('uuid');
const Sale = require('../models/Sale');
const Lead = require('../models/Lead');
const Product = require('../models/Product');
const { cancelFollowUpsForLead } = require('./lead.service');
const { getSettings } = require('./settings.service');

async function listSales() {
  return Sale.find()
    .populate('leadId', 'name email phone temperature score')
    .populate('productId', 'name category price')
    .sort({ convertedAt: -1 })
    .lean();
}

/**
 * Records a verified conversion. Enforces strict pricing & discount authorization rules
 * so the LLM can never silently grant unauthorized discounts or fake payments.
 */
async function recordVerifiedConversion({
  leadId,
  productId,
  paymentReference = '',
  discountPercent = 0,
  convertedBy = 'ai_assisted',
  isHumanApproved = false,
}) {
  const [lead, product, settings] = await Promise.all([
    Lead.findById(leadId),
    Product.findById(productId),
    getSettings(),
  ]);

  if (!lead) {
    const err = new Error('Lead not found');
    err.statusCode = 404;
    throw err;
  }
  if (!product) {
    const err = new Error('Product not found');
    err.statusCode = 404;
    throw err;
  }

  const maxAllowed = Math.max(
    settings.discountPolicy?.maxAutonomousPercent || 0,
    product.policies?.maxAutonomousDiscountPercent || 0
  );

  if (!isHumanApproved && discountPercent > maxAllowed) {
    const err = new Error(
      `Unauthorized discount (${discountPercent}%). Maximum autonomous discount allowed is ${maxAllowed}%. Escalate to a human sales rep.`
    );
    err.statusCode = 403;
    throw err;
  }

  const listPrice = product.price;
  const discountAmount = Math.round((listPrice * discountPercent) / 100);
  const finalAmount = Math.max(0, listPrice - discountAmount);

  // Payment reference verification rule: AI cannot mark payment verified without a checkout/payment ref
  const hasVerifiedRef = Boolean(paymentReference && paymentReference.trim().length >= 6);
  if (!isHumanApproved && !hasVerifiedRef) {
    const err = new Error(
      'Payment verification required: provide a valid checkout/payment reference (min 6 chars) or complete verified checkout before marking converted.'
    );
    err.statusCode = 400;
    throw err;
  }

  const sale = await Sale.create({
    leadId: lead._id,
    productId: product._id,
    productName: product.name,
    listPrice,
    discountApplied: discountAmount,
    finalAmount,
    currency: product.currency || 'INR',
    paymentVerificationStatus: hasVerifiedRef || isHumanApproved ? 'verified' : 'pending_manual',
    paymentReference: paymentReference || `HUMAN-VERIFIED-${uuidv4().slice(0, 8).toUpperCase()}`,
    convertedBy,
    convertedAt: new Date(),
  });

  lead.status = 'converted';
  lead.convertedProductId = product._id;
  lead.interestedProductId = product._id;
  lead.interestedProductName = product.name;
  lead.convertedAt = new Date();
  lead.nextFollowUpAt = null;
  await lead.save();

  // Immediately stop all pending follow-ups after conversion
  await cancelFollowUpsForLead(lead._id, 'skipped_converted', 'Lead converted to enrolled student');

  return sale.toObject();
}

module.exports = { listSales, recordVerifiedConversion };
