import React from 'react';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

export function KpiCard({ title, value, subtitle, icon: Icon, tone = 'slate' }) {
  const toneClasses = {
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-slate-300 transition-colors">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{title}</span>
        {Icon && (
          <div className={`rounded-lg p-2 border ${toneClasses[tone] || toneClasses.slate}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div className="mt-2.5 text-2xl font-semibold text-slate-900 tabular-nums">{value}</div>
      {subtitle && <div className="mt-1 text-xs text-slate-500">{subtitle}</div>}
    </div>
  );
}

export function TemperatureBadge({ temperature }) {
  const map = {
    hot: 'bg-rose-50 text-rose-700 border-rose-200',
    warm: 'bg-amber-50 text-amber-700 border-amber-200',
    cold: 'bg-sky-50 text-sky-700 border-sky-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${
        map[temperature] || map.cold
      }`}
    >
      {temperature || 'cold'}
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    new: 'bg-slate-100 text-slate-700 border-slate-200',
    contacted: 'bg-blue-50 text-blue-700 border-blue-200',
    qualified: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    negotiating: 'bg-amber-50 text-amber-700 border-amber-200',
    escalated: 'bg-orange-50 text-orange-700 border-orange-200',
    converted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    lost: 'bg-rose-50 text-rose-700 border-rose-200',
    opted_out: 'bg-zinc-100 text-zinc-600 border-zinc-300',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    sent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    skipped_opt_out: 'bg-zinc-100 text-zinc-600 border-zinc-300',
    skipped_converted: 'bg-teal-50 text-teal-700 border-teal-200',
    open: 'bg-rose-50 text-rose-700 border-rose-200',
    accepted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${
        map[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {(status || 'unknown').replace(/_/g, ' ')}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="rounded-full bg-slate-100 p-3 text-slate-500 mb-3">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-slate-500 gap-2">
      <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      <span>{label}</span>
    </div>
  );
}
