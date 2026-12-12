import React, { useEffect, useState } from 'react';
import { BookOpen, Search, RefreshCw, Edit3, Plus } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, LoadingSpinner } from '../components/UiPrimitives';

export default function ProductsPage() {
  const { addToast } = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [ragQuery, setRagQuery] = useState('');
  const [ragHits, setRagHits] = useState([]);
  const [searching, setSearching] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/products');
      setProducts(res.data.products || []);
    } catch {
      addToast('Failed to load products', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...editing,
        price: Number(editing.price),
        features: typeof editing.featuresText === 'string' ? editing.featuresText.split('\n').filter(Boolean) : editing.features,
        curriculum: typeof editing.curriculumText === 'string' ? editing.curriculumText.split('\n').filter(Boolean) : editing.curriculum,
      };
      if (editing._id) {
        await api.put(`/products/${editing._id}`, payload);
        addToast('Product updated & RAG knowledge re-indexed automatically!', 'success');
      } else {
        await api.post('/products', payload);
        addToast('New product created & indexed for AI retrieval!', 'success');
      }
      setEditing(null);
      loadProducts();
    } catch (err) {
      addToast(err.response?.data?.message || 'Save failed', 'error');
    }
  };

  const handleReindexAll = async () => {
    try {
      await api.post('/products/reindex-all');
      addToast('All product knowledge chunks re-indexed!', 'success');
    } catch {
      addToast('Reindex failed', 'error');
    }
  };

  const handleRagSearch = async (e) => {
    e.preventDefault();
    if (!ragQuery.trim()) return;
    setSearching(true);
    try {
      const res = await api.post('/products/search', { query: ragQuery, topK: 4 });
      setRagHits(res.data.hits || []);
    } catch {
      addToast('RAG search failed', 'error');
    } finally {
      setSearching(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading product catalog & RAG chunks..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products & Dynamic RAG Knowledge"
        subtitle="Edit course curriculum, pricing, and policies directly here — AI retrieval updates automatically with zero code changes."
        actions={
          <>
            <button
              onClick={handleReindexAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Re-index Knowledge
            </button>
            <button
              onClick={() =>
                setEditing({
                  name: '',
                  category: 'Software Engineering',
                  price: 10000,
                  duration: '12 Weeks',
                  eligibility: 'Open to learners',
                  description: '',
                  featuresText: '',
                  curriculumText: '',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Course
            </button>
          </>
        }
      />

      {/* Semantic RAG Playground */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
        <div className="text-xs font-semibold text-indigo-900 flex items-center gap-1.5">
          <BookOpen className="h-4 w-4" /> Test LangChain Semantic Product Retrieval
        </div>
        <form onSubmit={handleRagSearch} className="flex gap-2">
          <input
            type="text"
            value={ragQuery}
            onChange={(e) => setRagQuery(e.target.value)}
            placeholder="Ask a product question, e.g. 'Does AI course cover LangChain and what is the refund policy?'"
            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          />
          <button type="submit" disabled={searching} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white">
            <Search className="h-3.5 w-3.5" /> {searching ? 'Searching...' : 'Retrieve Chunks'}
          </button>
        </form>
        {ragHits.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {ragHits.map((hit, i) => (
              <div key={i} className="rounded-lg border border-indigo-100 bg-white p-3 text-xs">
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>{hit.productName} · {hit.section}</span>
                  <span className="font-mono text-indigo-600">score {hit.score}</span>
                </div>
                <p className="text-slate-600 mt-1 line-clamp-3">{hit.chunkText}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Product Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {products.map((p) => (
          <div key={p._id} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-indigo-600">{p.category}</span>
                  <h3 className="text-base font-semibold text-slate-900 mt-0.5">{p.name}</h3>
                </div>
                <span className="text-lg font-bold text-slate-900 tabular-nums">₹{p.price.toLocaleString('en-IN')}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{p.description}</p>
              <div className="text-xs text-slate-500">
                <span className="font-medium text-slate-700">Duration:</span> {p.duration}
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase text-slate-400 mb-1">Key Topics & Features</div>
                <ul className="space-y-1 text-xs text-slate-600 list-disc list-inside">
                  {(p.features || []).slice(0, 5).map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600 border border-slate-100">
                <div><strong>EMI:</strong> {p.policies?.emiPolicy}</div>
                <div className="mt-0.5"><strong>Refund:</strong> {p.policies?.refundPolicy}</div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-400">{p.knowledgeChunks?.length || 0} RAG chunks indexed</span>
              <button
                onClick={() =>
                  setEditing({
                    ...p,
                    featuresText: (p.features || []).join('\n'),
                    curriculumText: (p.curriculum || []).join('\n'),
                  })
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit Knowledge
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <form onSubmit={handleSaveEdit} className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl space-y-3 my-8">
            <h3 className="text-sm font-semibold text-slate-900">
              {editing._id ? `Edit ${editing.name}` : 'Create Course'}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Course Name</label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Price (INR)</label>
                <input
                  type="number"
                  required
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <textarea
                rows={2}
                required
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Features (one per line)</label>
              <textarea
                rows={3}
                value={editing.featuresText}
                onChange={(e) => setEditing({ ...editing, featuresText: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Curriculum Modules (one per line)</label>
              <textarea
                rows={3}
                value={editing.curriculumText}
                onChange={(e) => setEditing({ ...editing, curriculumText: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg border px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white">
                Save & Re-index RAG
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
