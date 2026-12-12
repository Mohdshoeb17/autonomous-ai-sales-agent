const productService = require('../services/product.service');
const ragService = require('../services/rag.service');

async function list(req, res, next) {
  try {
    const products = await productService.listProducts({ activeOnly: req.query.activeOnly === 'true' });
    res.json({ success: true, products });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const product = await productService.getProductById(req.params.id);
    res.json({ success: true, product });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const product = await productService.createProduct(req.body);
    res.status(201).json({ success: true, product });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const product = await productService.updateProduct(req.params.id, req.body);
    res.json({ success: true, product });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await productService.deleteProduct(req.params.id);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function reindex(req, res, next) {
  try {
    const result = req.params.id
      ? await ragService.indexProductKnowledge(req.params.id)
      : await ragService.reindexAllProducts();
    res.json({ success: true, result });
  } catch (err) {
    next(err);
  }
}

async function semanticSearch(req, res, next) {
  try {
    const { query, topK = 5, productId = null } = req.body;
    if (!query) return res.status(400).json({ success: false, message: 'query is required' });
    const hits = await ragService.retrieveProductKnowledge(query, { topK, productId });
    res.json({ success: true, hits });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getOne, create, update, remove, reindex, semanticSearch };
