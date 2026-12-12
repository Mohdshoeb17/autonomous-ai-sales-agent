const Product = require('../models/Product');
const { indexProductKnowledge } = require('./rag.service');

async function listProducts({ activeOnly = false } = {}) {
  const filter = activeOnly ? { isActive: true } : {};
  return Product.find(filter).select('-knowledgeChunks.embedding').sort({ price: 1 }).lean();
}

async function getProductById(id) {
  const product = await Product.findById(id).select('-knowledgeChunks.embedding').lean();
  if (!product) {
    const err = new Error('Product not found');
    err.statusCode = 404;
    throw err;
  }
  return product;
}

async function createProduct(data) {
  const slug =
    data.slug ||
    data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  const product = await Product.create({ ...data, slug });
  await indexProductKnowledge(product._id);
  return Product.findById(product._id).select('-knowledgeChunks.embedding').lean();
}

async function updateProduct(id, updates) {
  const product = await Product.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
  if (!product) {
    const err = new Error('Product not found');
    err.statusCode = 404;
    throw err;
  }
  await indexProductKnowledge(product._id);
  return Product.findById(product._id).select('-knowledgeChunks.embedding').lean();
}

async function deleteProduct(id) {
  const product = await Product.findByIdAndDelete(id);
  if (!product) {
    const err = new Error('Product not found');
    err.statusCode = 404;
    throw err;
  }
  return { deleted: true, id };
}

module.exports = { listProducts, getProductById, createProduct, updateProduct, deleteProduct };
