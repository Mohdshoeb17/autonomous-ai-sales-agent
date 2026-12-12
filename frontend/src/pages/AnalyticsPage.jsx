import React, { useEffect, useState } from 'react';
import { BarChart3, Wrench } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import api from '../api/client';
import { PageHeader, StatusBadge, LoadingSpinner } from '../components/UiPrimitives';

export default function AnalyticsPage() {
  const [overview, setOverview] = useState(null);
  const [toolLogs, setToolLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/analytics/overview'), api.get('/agent/tools/logs')])
      .then(([ovRes, logRes]) => {
        setOverview(ovRes.data);
        setToolLogs(logRes.data.logs || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading deep-dive analytics & AI tool audit logs..." />;

  const charts = overview?.charts || {};
  const ai = overview?.aiMetrics || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales & AI Telemetry Analytics"
        subtitle="Measured pipeline conversion trends, product revenue, objection frequency, and tool execution audit logs."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Lead & Conversion Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="leads" stroke="#6366f1" strokeWidth={2} name="New Leads" />
                <Line type="monotone" dataKey="conversions" stroke="#10b981" strokeWidth={2} name="Conversions" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Revenue by Product (₹)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.productDemand || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="product" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#10b981" name="Revenue (₹)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tool Execution Audit Log */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Wrench className="h-4 w-4 text-indigo-600" /> AI Tool Execution Audit Log ({ai.totalToolCalls ?? toolLogs.length} calls · {ai.toolSuccessRate ?? 100}% success)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Tool Name</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Latency</th>
                <th className="px-4 py-2.5">Arguments</th>
                <th className="px-4 py-2.5">Error Details</th>
                <th className="px-4 py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {toolLogs.slice(0, 25).map((log) => (
                <tr key={log._id}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-indigo-700">{log.toolName}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={log.status === 'success' ? 'completed' : log.status === 'policy_blocked' ? 'escalated' : 'lost'} />
                    <span className="ml-1.5 text-[11px] text-slate-500">{log.status}</span>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">{log.latencyMs}ms</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] max-w-xs truncate">{JSON.stringify(log.arguments)}</td>
                  <td className="px-4 py-2.5 text-rose-600 max-w-xs truncate">{log.errorDetails || '—'}</td>
                  <td className="px-4 py-2.5 text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
