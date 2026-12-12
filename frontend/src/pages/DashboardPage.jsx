import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Flame,
  CheckCircle2,
  IndianRupee,
  TrendingUp,
  CalendarClock,
  AlertTriangle,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../api/client';
import { PageHeader, KpiCard, LoadingSpinner, EmptyState } from '../components/UiPrimitives';

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics/overview');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  if (loading) return <LoadingSpinner label="Loading MongoDB dashboard metrics..." />;

  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Could not load dashboard"
        description={error}
        action={
          <button onClick={fetchOverview} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white">
            Retry
          </button>
        }
      />
    );
  }

  const k = data?.kpis || {};
  const charts = data?.charts || {};
  const ai = data?.aiMetrics || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Sales Dashboard"
        subtitle="Real-time MongoDB-backed pipeline, revenue, and autonomous AI performance."
        actions={
          <>
            <button
              onClick={fetchOverview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <Link
              to="/chat"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Sparkles className="h-3.5 w-3.5" /> Launch AI Sales Chat
            </Link>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Leads" value={k.totalLeads ?? 0} subtitle={`${k.newLeads ?? 0} new · ${k.qualifiedLeads ?? 0} qualified`} icon={Users} tone="indigo" />
        <KpiCard title="Hot Leads" value={k.hotLeads ?? 0} subtitle={`Avg score: ${k.avgLeadScore ?? 0}/100`} icon={Flame} tone="rose" />
        <KpiCard title="Conversions" value={k.convertedLeads ?? 0} subtitle={`${k.conversionRate ?? 0}% conversion rate`} icon={CheckCircle2} tone="emerald" />
        <KpiCard
          title="Verified Revenue"
          value={`₹${(k.totalRevenue ?? 0).toLocaleString('en-IN')}`}
          subtitle={`${k.lostLeads ?? 0} lost · ${k.optedOutLeads ?? 0} opted out`}
          icon={IndianRupee}
          tone="emerald"
        />
        <KpiCard
          title="Active Queue"
          value={k.pendingFollowUps ?? 0}
          subtitle={`${k.openEscalations ?? 0} open escalations`}
          icon={CalendarClock}
          tone="amber"
        />
      </div>

      {/* AI Performance Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
        <div>
          <div className="text-[11px] font-medium uppercase text-indigo-700">AI Turns</div>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">{ai.totalAssistantTurns ?? 0}</div>
        </div>
        <div>
          <div className="text-[11px] font-medium uppercase text-indigo-700">Tool Success Rate</div>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">{ai.toolSuccessRate ?? 100}%</div>
        </div>
        <div>
          <div className="text-[11px] font-medium uppercase text-indigo-700">Avg / P95 Latency</div>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">
            {ai.avgLatencyMs ?? 0}ms / {ai.p95LatencyMs ?? 0}ms
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium uppercase text-indigo-700">Est. AI Cost</div>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">${(ai.totalAiCostUsd ?? 0).toFixed(4)}</div>
        </div>
      </div>

      {k.totalLeads === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No leads recorded yet"
          description="Start an AI sales conversation or seed synthetic demo data to populate charts."
          action={
            <Link to="/chat" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white">
              Open AI Sales Chat
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Sales Funnel */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Sales Funnel</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.funnel || []} layout="vertical" margin={{ left: 24, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="stage" type="category" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Revenue & Conversion Trends */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Revenue & Lead Trends</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.trends || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="revenue" stroke="#10b981" fill="#d1fae5" name="Revenue (₹)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Product Demand */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Product Demand & Conversions</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.productDemand || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="product" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="interestedLeads" fill="#6366f1" name="Interested Leads" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="conversions" fill="#10b981" name="Conversions" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Lead Sources & Objections */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">Lead Sources</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={charts.leadSources || []} dataKey="count" nameKey="source" outerRadius={70} label>
                      {(charts.leadSources || []).map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">Objection Distribution</h3>
              <div className="h-56">
                {charts.objectionDistribution?.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.objectionDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">No objections logged yet</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
