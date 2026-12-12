import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Download, Users, ExternalLink } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, TemperatureBadge, StatusBadge, LoadingSpinner, EmptyState } from '../components/UiPrimitives';

export default function LeadsPage() {
  const { addToast } = useToast();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [temperature, setTemperature] = useState('');
  const [status, setStatus] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '+91-98000-00000',
    persona: 'fresh_graduate',
    budget: 12000,
    careerGoal: '',
    purchaseTimeline: 'within_1_month',
  });

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (temperature) params.temperature = temperature;
      if (status) params.status = status;
      const res = await api.get('/leads', { params });
      setLeads(res.data.leads || []);
    } catch (err) {
      addToast('Failed to load leads', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [temperature, status]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/leads', { ...form, budget: Number(form.budget) });
      addToast('Lead created & qualified automatically', 'success');
      setShowCreate(false);
      setForm({ name: '', email: '', phone: '+91-98000-00000', persona: 'fresh_graduate', budget: 12000, careerGoal: '', purchaseTimeline: 'within_1_month' });
      fetchLeads();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create lead', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/leads/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'skillbridge-leads.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      addToast('Exported leads CSV', 'success');
    } catch {
      addToast('Export failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leads Management"
        subtitle="Track lead qualification scores, objections, follow-ups, and marketing consent."
        actions={
          <>
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" /> Add Lead
            </button>
          </>
        }
      />

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchLeads()}
            placeholder="Search by name, email, goal, or course..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={temperature}
          onChange={(e) => setTemperature(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value="">All Temperatures</option>
          <option value="hot">Hot</option>
          <option value="warm">Warm</option>
          <option value="cold">Cold</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value="">All Statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="qualified">Qualified</option>
          <option value="negotiating">Negotiating</option>
          <option value="escalated">Escalated</option>
          <option value="converted">Converted</option>
          <option value="lost">Lost</option>
          <option value="opted_out">Opted Out</option>
        </select>
        <button onClick={fetchLeads} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white">
          Search
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading CRM leads..." />
      ) : leads.length === 0 ? (
        <EmptyState icon={Users} title="No matching leads found" description="Try clearing filters or create a new synthetic lead." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-medium">Lead</th>
                <th className="px-4 py-3 font-medium">Interested Product</th>
                <th className="px-4 py-3 font-medium">Budget</th>
                <th className="px-4 py-3 font-medium">Score / Temp</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Consent</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((lead) => (
                <tr key={lead._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{lead.name}</div>
                    <div className="text-[11px] text-slate-500">{lead.email}</div>
                    {lead.demoScenarioTag && (
                      <span className="inline-block mt-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-mono text-indigo-700">
                        {lead.demoScenarioTag}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>{lead.interestedProductName || lead.interestedProductId?.name || 'Undecided'}</div>
                    <div className="text-[11px] text-slate-400 truncate max-w-[200px]">{lead.careerGoal}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800 tabular-nums">
                    {lead.budget ? `₹${lead.budget.toLocaleString('en-IN')}` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 tabular-nums">{lead.score}</span>
                      <TemperatureBadge temperature={lead.temperature} />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={lead.status} />
                  </td>
                  <td className="px-4 py-3">
                    {lead.consent?.optedOut ? (
                      <span className="text-rose-600 font-medium">Opted Out</span>
                    ) : (
                      <span className="text-emerald-600 font-medium">Allowed</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/leads/${lead._id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Details <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Create Synthetic Lead</h3>
            <input
              type="text"
              required
              placeholder="Full Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email (synthetic)"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                placeholder="Budget (INR)"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={form.persona}
                onChange={(e) => setForm({ ...form, persona: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="college_student">College Student</option>
                <option value="fresh_graduate">Fresh Graduate</option>
                <option value="working_professional">Working Professional</option>
                <option value="career_switcher">Career Switcher</option>
                <option value="job_seeker">Job Seeker</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Career goal (e.g. Become MERN developer)"
              value={form.careerGoal}
              onChange={(e) => setForm({ ...form, careerGoal: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white">
                Save Lead
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
