const mongoose = require('mongoose');

const saleSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    listPrice: { type: Number, required: true },
    discountApplied: { type: Number, default: 0, min: 0 },
    finalAmount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    paymentVerificationStatus: {
      type: String,
      enum: ['verified', 'pending_manual', 'failed'],
      default: 'verified',
    },
    paymentReference: { type: String, required: true },
    convertedBy: { type: String, enum: ['ai_assisted', 'human_rep'], default: 'ai_assisted' },
    convertedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Sale', saleSchema);
