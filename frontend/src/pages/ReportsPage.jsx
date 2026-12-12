import React, { useEffect, useState } from 'react';
import { FileText, Download, Sparkles, Database } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, LoadingSpinner, EmptyState } from '../components/UiPrimitives';

export default function ReportsPage() {
  const { addToast } = useToast();
  const [reports, setReports] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports');
      const list = res.data.reports || [];
      setReports(list);
      if (list.length && !selected) setSelected(list[0]);
    } catch {
      addToast('Failed to load reports', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await api.post('/reports/generate', { type: 'on_demand' });
      addToast('Management report generated & stored in MongoDB!', 'success');
      setSelected(res.data.report);
      loadReports();
    } catch {
      addToast('Report generation failed', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (id, format = 'md') => {
    try {
      const res = await api.get(`/reports/${id}/download?format=${format}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `skillbridge-report.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      addToast('Download failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading automated management reports..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automated Management Reports"
        subtitle="Daily scheduled & on-demand executive reports clearly separating measured MongoDB metrics from AI interpretations."
        actions={
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" /> {generating ? 'Generating...' : 'Generate New Report'}
          </button>
        }
      />

      {reports.length === 0 ? (
        <EmptyState icon={FileText} title="No reports generated yet" description="Click 'Generate New Report' to create an executive summary." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* History List */}
          <div className="lg:col-span-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Report History</div>
            {reports.map((r) => (
              <button
                key={r._id}
                onClick={() => setSelected(r)}
                className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                  selected?._id === r._id
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">{r.title}</div>
                <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
                  <span>{r.generatedBy.replace(/_/g, ' ')}</span>
                  <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Selected Report Detail */}
          {selected && (
            <div className="lg:col-span-8 space-y-5">
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{selected.title}</h2>
                    <p className="text-xs text-slate-500">Generated: {new Date(selected.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDownload(selected._id, 'md')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" /> Markdown
                    </button>
                    <button
                      onClick={() => handleDownload(selected._id, 'json')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" /> JSON
                    </button>
                  </div>
                </div>

                {/* Section 1: Measured Data */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    <Database className="h-4 w-4" /> Section 1: Measured MongoDB Data (Verified Facts)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                      <div className="text-[11px] text-slate-500">Total Leads</div>
                      <div className="text-lg font-semibold text-slate-900 tabular-nums">
                        {selected.measuredData?.salesPerformance?.totalLeads ?? 0}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                      <div className="text-[11px] text-slate-500">Conversion Rate</div>
                      <div className="text-lg font-semibold text-slate-900 tabular-nums">
                        {selected.measuredData?.salesPerformance?.conversionRatePercent ?? 0}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                      <div className="text-[11px] text-slate-500">Revenue</div>
                      <div className="text-lg font-semibold text-slate-900 tabular-nums">
                        ₹{(selected.measuredData?.salesPerformance?.totalRevenueInr ?? 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                      <div className="text-[11px] text-slate-500">Tool Success</div>
                      <div className="text-lg font-semibold text-slate-900 tabular-nums">
                        {selected.measuredData?.aiSystemPerformance?.toolSuccessRate ?? 100}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 2: AI Interpretations */}
                <div className="space-y-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-800">
                      <Sparkles className="h-4 w-4" /> Section 2: Interpretation & Strategic Recommendations
                    </span>
                    <span className="text-[11px] font-mono text-indigo-600">{selected.aiInterpretation?.modelUsed}</span>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 mb-1">What Happened</h4>
                    <p className="text-xs text-slate-700 leading-relaxed">{selected.aiInterpretation?.whatHappened}</p>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 mb-1">Why It Happened</h4>
                    <p className="text-xs text-slate-700 leading-relaxed">{selected.aiInterpretation?.whyItHappened}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 mb-1.5">Follow-Up Recommendations</h4>
                      <ul className="list-disc list-inside space-y-1 text-xs text-slate-700">
                        {(selected.aiInterpretation?.followUpRecommendations || []).map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 mb-1.5">What Business Should Do Next</h4>
                      <ul className="list-disc list-inside space-y-1 text-xs text-slate-700">
                        {(selected.aiInterpretation?.businessRecommendations || []).map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
