const { Document } = require('@langchain/core/documents');
const { GoogleGenerativeAIEmbeddings } = require('@langchain/google-genai');
const Product = require('../models/Product');
const env = require('../config/env');

const VOCAB_SYNONYMS = {
  mern: ['full', 'stack', 'react', 'node', 'express', 'mongodb', 'web'],
  fullstack: ['full', 'stack', 'html', 'css', 'javascript', 'react', 'node', 'mongodb'],
  web: ['full', 'stack', 'html', 'css', 'javascript', 'react', 'node'],
  frontend: ['html', 'css', 'javascript', 'react'],
  backend: ['node', 'express', 'mongodb', 'api'],
  genai: ['ai', 'llm', 'langchain', 'rag', 'prompt', 'python'],
  llm: ['ai', 'genai', 'langchain', 'rag', 'prompt'],
  rag: ['ai', 'genai', 'langchain', 'retrieval', 'embeddings'],
  ml: ['data', 'science', 'machine', 'learning', 'python', 'statistics'],
  analytics: ['data', 'science', 'sql', 'statistics', 'python'],
  price: ['cost', 'fee', 'fees', 'rupees', 'inr', 'emi', 'discount', 'expensive'],
  refund: ['policy', 'money', 'back', 'cancel'],
  job: ['placement', 'career', 'interview', 'switch', 'eligibility'],
  competitor: ['compare', 'comparison', 'coursera', 'udemy', 'scaler', 'upgrad'],
};

function tokenize(text) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s₹]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  const expanded = new Set(words);
  for (const w of words) {
    if (VOCAB_SYNONYMS[w]) {
      for (const syn of VOCAB_SYNONYMS[w]) expanded.add(syn);
    }
  }
  return Array.from(expanded);
}

/**
 * Deterministic lightweight 64-dim hashed embedding for offline/fallback resilience
 */
function computeLocalDeterministicVector(text, dims = 64) {
  const vec = new Array(dims).fill(0);
  const tokens = tokenize(text);
  for (const token of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dims;
    vec[idx] += 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

function cosineSimilarity(a, b) {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function buildProductDocuments(product) {
  const docs = [];

  docs.push(
    new Document({
      pageContent: `${product.name} (${product.category}). Price: ₹${product.price} ${product.currency}. Duration: ${product.duration}. Description: ${product.description}`,
      metadata: { productId: product._id.toString(), productName: product.name, section: 'Overview & Pricing' },
    })
  );

  if (product.curriculum?.length) {
    docs.push(
      new Document({
        pageContent: `${product.name} Curriculum & Modules: ${product.curriculum.join(', ')}. Features: ${(product.features || []).join(', ')}.`,
        metadata: { productId: product._id.toString(), productName: product.name, section: 'Curriculum & Features' },
      })
    );
  }

  docs.push(
    new Document({
      pageContent: `${product.name} Eligibility & Benefits. Who should join: ${product.eligibility}. Target personas: ${(product.targetPersonas || []).join(', ')}. Benefits: ${(product.benefits || []).join('; ')}.`,
      metadata: { productId: product._id.toString(), productName: product.name, section: 'Eligibility & Benefits' },
    })
  );

  docs.push(
    new Document({
      pageContent: `${product.name} Policies: Refund Policy: ${product.policies?.refundPolicy || ''}. EMI Policy: ${product.policies?.emiPolicy || ''}. Discount Policy: ${product.policies?.discountPolicy || ''}. Max Autonomous Discount: ${product.policies?.maxAutonomousDiscountPercent ?? 0}%.`,
      metadata: { productId: product._id.toString(), productName: product.name, section: 'Policies & Pricing Rules' },
    })
  );

  if (product.faqs?.length) {
    const faqText = product.faqs.map((f) => `Q: ${f.question} A: ${f.answer}`).join(' | ');
    docs.push(
      new Document({
        pageContent: `${product.name} Frequently Asked Questions: ${faqText}`,
        metadata: { productId: product._id.toString(), productName: product.name, section: 'FAQs' },
      })
    );
  }

  if (product.competitorComparisons?.length) {
    const compText = product.competitorComparisons
      .map(
        (c) =>
          `Comparison vs ${c.competitorName}: ${c.comparisonSummary}. Advantages: ${(c.skillbridgeAdvantages || []).join(', ')}`
      )
      .join(' | ');
    docs.push(
      new Document({
        pageContent: `${product.name} Verified Competitor Comparisons: ${compText}`,
        metadata: { productId: product._id.toString(), productName: product.name, section: 'Competitor Comparisons' },
      })
    );
  }

  return docs;
}

async function generateEmbeddingVector(text) {
  if (env.geminiApiKey && env.geminiApiKey !== 'your_google_gemini_api_key_here') {
    try {
      const embedder = new GoogleGenerativeAIEmbeddings({
        apiKey: env.geminiApiKey,
        modelName: env.geminiEmbeddingModel || 'text-embedding-004',
      });
      const vector = await embedder.embedQuery(text);
      if (Array.isArray(vector) && vector.length > 0) {
        return { vector, model: env.geminiEmbeddingModel || 'text-embedding-004' };
      }
    } catch (err) {
      console.warn(`[RAG] Gemini embedding unavailable, using local hybrid vector: ${err.message}`);
    }
  }
  return { vector: computeLocalDeterministicVector(text), model: 'local-hybrid-v1' };
}

async function indexProductKnowledge(productId) {
  const product = await Product.findById(productId);
  if (!product) {
    const err = new Error('Product not found for indexing');
    err.statusCode = 404;
    throw err;
  }

  const docs = buildProductDocuments(product);
  const chunks = [];

  for (const doc of docs) {
    const { vector, model } = await generateEmbeddingVector(doc.pageContent);
    chunks.push({
      section: doc.metadata.section,
      chunkText: doc.pageContent,
      embedding: vector,
      embeddingModel: model,
    });
  }

  product.knowledgeChunks = chunks;
  product.lastIndexedAt = new Date();
  await product.save();
  return { productId: product._id, productName: product.name, chunksIndexed: chunks.length };
}

async function reindexAllProducts() {
  const products = await Product.find({ isActive: true });
  const results = [];
  for (const p of products) {
    results.push(await indexProductKnowledge(p._id));
  }
  return results;
}

function keywordOverlapScore(query, text) {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return 0;
  const tLower = String(text || '').toLowerCase();
  let hits = 0;
  for (const tok of qTokens) {
    if (tLower.includes(tok)) hits += 1;
  }
  return hits / qTokens.length;
}

/**
 * Semantic + Hybrid RAG retrieval over MongoDB-stored LangChain product chunks.
 */
async function retrieveProductKnowledge(query, { topK = 5, productId = null } = {}) {
  const filter = { isActive: true };
  if (productId) filter._id = productId;

  const products = await Product.find(filter).lean();
  if (!products.length) return [];

  // Lazy-index any product missing knowledgeChunks
  for (const p of products) {
    if (!p.knowledgeChunks || p.knowledgeChunks.length === 0) {
      await indexProductKnowledge(p._id);
    }
  }

  const refreshed = await Product.find(filter).lean();
  const { vector: queryGeminiVec, model: queryModel } = await generateEmbeddingVector(query);
  const queryLocalVec = computeLocalDeterministicVector(query);

  const scored = [];
  for (const p of refreshed) {
    for (const chunk of p.knowledgeChunks || []) {
      let vecSim = 0;
      if (chunk.embeddingModel === queryModel && chunk.embedding?.length === queryGeminiVec.length) {
        vecSim = cosineSimilarity(queryGeminiVec, chunk.embedding);
      } else {
        const chunkLocalVec = computeLocalDeterministicVector(chunk.chunkText);
        vecSim = cosineSimilarity(queryLocalVec, chunkLocalVec);
      }
      const kwScore = keywordOverlapScore(query, chunk.chunkText);
      const nameBonus = query.toLowerCase().includes(p.name.toLowerCase()) ? 0.25 : 0;
      const hybridScore = Number((0.55 * vecSim + 0.45 * kwScore + nameBonus).toFixed(4));

      scored.push({
        productId: p._id.toString(),
        productName: p.name,
        price: p.price,
        currency: p.currency,
        section: chunk.section,
        chunkText: chunk.chunkText,
        score: hybridScore,
        retrievalMethod: chunk.embeddingModel === queryModel ? `langchain-embedding+${queryModel}` : 'local-hybrid-vector',
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

module.exports = {
  indexProductKnowledge,
  reindexAllProducts,
  retrieveProductKnowledge,
  computeLocalDeterministicVector,
};
