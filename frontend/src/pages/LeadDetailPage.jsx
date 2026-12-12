import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ShieldOff, CheckCircle2, RefreshCw, MessageSquarePlus } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, TemperatureBadge, StatusBadge, LoadingSpinner } from '../components/UiPrimitives';

export default function LeadDetailPage() {
  const { id } = useParams();
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [selectedConvertProd, setSelectedConvertProd] = useState('');
  const [paymentRef, setPaymentRef] = useState('SB-PAY-VERIFIED-01');

  const fetchDetail = async () => {
    setLoading(true);
    try {
      const [leadRes, prodRes] = await Promise.all([api.get(`/leads/${id}`), api.get('/products')]);
      setData(leadRes.data);
      setProducts(prodRes.data.products || []);
      if (leadRes.data.lead?.interestedProductId?._id) {
        setSelectedConvertProd(leadRes.data.lead.interestedProductId._id);
      } else if (prodRes.data.products?.[0]) {
        setSelectedConvertProd(prodRes.data.products[0]._id);
      }
    } catch {
      addToast('Failed to load lead details', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const handleQualify = async () => {
    try {
      await api.post(`/leads/${id}/qualify`);
      addToast('Lead score recalculated', 'success');
      fetchDetail();
    } catch {
      addToast('Qualification failed', 'error');
    }
  };

  const handleStatusChange = async (newStatus) => {
    try {
      await api.put(`/leads/${id}`, { status: newStatus });
      addToast(`Status updated to ${newStatus}`, 'success');
      fetchDetail();
    } catch (err) {
      addToast(err.response?.data?.message || 'Status update failed', 'error');
    }
  };

  const handleOptOut = async () => {
    try {
      const res = await api.post(`/leads/${id}/opt-out`, { reason: 'Marked opt-out by sales advisor' });
      addToast(`Opted out; cancelled ${res.data.cancelledFollowUps} pending follow-ups.`, 'info');
      fetchDetail();
    } catch {
      addToast('Opt-out failed', 'error');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    try {
      await api.post(`/leads/${id}/notes`, { content: noteText });
      setNoteText('');
      addToast('Internal note saved', 'success');
      fetchDetail();
    } catch {
      addToast('Could not save note', 'error');
    }
  };

  const handleVerifyConversion = async () => {
    try {
      await api.post('/sales/verify-conversion', {
        leadId: id,
        productId: selectedConvertProd,
        paymentReference: paymentRef,
        discountPercent: 0,
      });
      addToast('Verified sale recorded & lead marked converted!', 'success');
      fetchDetail();
    } catch (err) {
      addToast(err.response?.data?.message || 'Conversion verification failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading lead 360° profile..." />;
  if (!data?.lead) return null;

  const { lead, conversations, followUps } = data;
  const breakdown = lead.qualificationBreakdown || {};

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/leads" className="inline-flex items-center gap-1 hover:text-slate-900">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Leads
        </Link>
      </div>

      <PageHeader
        title={lead.name}
        subtitle={`${lead.email} · ${lead.phone} · Persona: ${(lead.persona || 'unknown').replace(/_/g, ' ')}`}
        actions={
          <>
            <button
              onClick={handleQualify}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Re-score Lead
            </button>
            {!lead.consent?.optedOut && (
              <button
                onClick={handleOptOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                <ShieldOff className="h-3.5 w-3.5" /> Enforce Opt-Out
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Qualification & Conversion */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Qualification Engine</span>
              <div className="flex items-center gap-2">
                <TemperatureBadge temperature={lead.temperature} />
                <StatusBadge status={lead.status} />
              </div>
            </div>
            <div className="text-3xl font-bold text-slate-900 tabular-nums">{lead.score}/100</div>
            <p className="text-xs text-slate-600">{lead.qualificationReason}</p>

            <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
              {Object.entries(breakdown).map(([key, val]) => (
                <div key={key}>
                  <div className="flex justify-between text-slate-600 mb-0.5">
                    <span className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                    <span className="font-mono font-medium">{val}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${Math.min(100, val * 5)}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Automated Disposition</span>
                <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-medium text-indigo-700">
                  {(lead.salesDisposition || 'pending_discovery').replace(/_/g, ' ')}
                </span>
              </div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pipeline Status</label>
              <select
                value={lead.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                disabled={lead.status === 'converted'}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="qualified">Qualified</option>
                <option value="negotiating">Negotiating</option>
                <option value="escalated">Escalated</option>
                <option value="lost">Lost</option>
                <option value="opted_out">Opted Out</option>
                <option value="converted">Converted</option>
              </select>
            </div>
          </div>

          {lead.status !== 'converted' && !lead.consent?.optedOut && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Record Verified Conversion
              </h3>
              <select
                value={selectedConvertProd}
                onChange={(e) => setSelectedConvertProd(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
              >
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} — ₹{p.price.toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="Verified Checkout Reference"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono"
              />
              <button
                onClick={handleVerifyConversion}
                className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-medium text-white hover:bg-emerald-500"
              >
                Verify Payment & Convert Lead
              </button>
            </div>
          )}

          {/* Objections */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Recorded Objections</h3>
            {lead.objections?.length ? (
              lead.objections.map((o, i) => (
                <div key={i} className="rounded-lg bg-amber-50 border border-amber-100 p-2.5 text-xs">
                  <div className="font-semibold text-amber-900 capitalize">{o.category.replace(/_/g, ' ')}</div>
                  <div className="text-amber-800 mt-0.5">{o.rawText}</div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400">No objections raised.</p>
            )}
          </div>
        </div>

        {/* Right: AI Summary, Conversations, Follow-ups, Notes */}
        <div className="lg:col-span-2 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">AI Summary & Profile</h3>
            <p className="text-sm text-slate-700">{lead.aiSummary || 'No AI summary generated yet.'}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-3 border-t border-slate-100 text-xs">
              <div>
                <div className="text-slate-400">Budget</div>
                <div className="font-medium text-slate-800">{lead.budget ? `₹${lead.budget.toLocaleString('en-IN')}` : '—'}</div>
              </div>
              <div>
                <div className="text-slate-400">Interest</div>
                <div className="font-medium text-slate-800">{lead.interestedProductName || 'Undecided'}</div>
              </div>
              <div>
                <div className="text-slate-400">Timeline</div>
                <div className="font-medium text-slate-800 capitalize">{(lead.purchaseTimeline || 'unknown').replace(/_/g, ' ')}</div>
              </div>
              <div>
                <div className="text-slate-400">Intent</div>
                <div className="font-medium text-slate-800 capitalize">{lead.purchaseIntent}</div>
              </div>
            </div>
          </div>

          {/* Conversation History */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Conversation History</h3>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-400">No chat sessions yet.</p>
            ) : (
              conversations.map((conv) => (
                <div key={conv._id} className="space-y-2 border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
                  <div className="text-[11px] font-mono text-slate-400">Session: {conv.sessionId}</div>
                  {(conv.messages || []).map((m, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg p-3 text-xs ${
                        m.role === 'user' ? 'bg-indigo-50 text-indigo-950 ml-8' : 'bg-slate-50 text-slate-800 mr-8 border border-slate-100'
                      }`}
                    >
                      <span className="font-semibold uppercase text-[10px] mr-2">{m.role}:</span>
                      <span>{m.content}</span>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>

          {/* Internal Notes */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Advisor Internal Notes</h3>
            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add internal advisor note..."
                className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
              <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white">
                <MessageSquarePlus className="h-3.5 w-3.5" /> Add Note
              </button>
            </form>
            <div className="space-y-2">
              {(lead.internalNotes || []).map((n, i) => (
                <div key={i} className="rounded-lg bg-slate-50 p-2.5 text-xs border border-slate-100">
                  <div className="font-medium text-slate-700">{n.authorName}</div>
                  <div className="text-slate-600 mt-0.5">{n.content}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
