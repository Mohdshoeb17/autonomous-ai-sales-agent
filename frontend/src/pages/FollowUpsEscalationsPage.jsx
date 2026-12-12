import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Play, RotateCw, UserCheck, AlertOctagon, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, StatusBadge, LoadingSpinner, EmptyState } from '../components/UiPrimitives';

export default function FollowUpsEscalationsPage() {
  const { addToast } = useToast();
  const [followUps, setFollowUps] = useState([]);
  const [escalations, setEscalations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('followups');
  const [noteInput, setNoteInput] = useState({});

  const loadData = async () => {
    setLoading(true);
    try {
      const [fuRes, escRes] = await Promise.all([api.get('/followups'), api.get('/escalations')]);
      setFollowUps(fuRes.data.followUps || []);
      setEscalations(escRes.data.escalations || []);
    } catch {
      addToast('Failed to load queue data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunDueCron = async () => {
    try {
      const res = await api.post('/followups/process-due');
      const s = res.data.summary;
      addToast(
        `Cron executed: ${s.sent} sent, ${s.skippedOptOut} skipped (opt-out), ${s.skippedConverted} skipped (converted)`,
        'success'
      );
      loadData();
    } catch {
      addToast('Queue run failed', 'error');
    }
  };

  const handleRetry = async (id) => {
    try {
      await api.post(`/followups/${id}/retry`);
      addToast('Follow-up retried', 'success');
      loadData();
    } catch {
      addToast('Retry failed', 'error');
    }
  };

  const handleAcceptEsc = async (id) => {
    try {
      await api.post(`/escalations/${id}/accept`);
      addToast('Escalation accepted', 'success');
      loadData();
    } catch {
      addToast('Accept failed', 'error');
    }
  };

  const handleAddEscNote = async (id) => {
    const content = noteInput[id];
    if (!content?.trim()) return;
    try {
      await api.post(`/escalations/${id}/notes`, { content });
      setNoteInput((prev) => ({ ...prev, [id]: '' }));
      addToast('Note added to escalation', 'success');
      loadData();
    } catch {
      addToast('Failed to add note', 'error');
    }
  };

  const handleResolveEsc = async (id, leadStatus) => {
    try {
      await api.patch(`/escalations/${id}/resolve`, { leadStatus, resolutionNote: `Resolved with status ${leadStatus}` });
      addToast('Escalation resolved & lead updated', 'success');
      loadData();
    } catch {
      addToast('Resolve failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading follow-up & human escalation queues..." />;

  const sentNotifications = followUps.filter((f) => f.notificationTitle);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Follow-ups & Human Handoff Queue"
        subtitle="Autonomous node-cron follow-up scheduler with opt-out guardrails and human sales rep escalation management."
        actions={
          <button
            onClick={handleRunDueCron}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Play className="h-3.5 w-3.5" /> Execute Due Follow-ups Now
          </button>
        }
      />

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab('followups')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
            tab === 'followups' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Follow-up Queue ({followUps.length})
        </button>
        <button
          onClick={() => setTab('escalations')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
            tab === 'escalations' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Human Escalations ({escalations.filter((e) => e.status !== 'resolved').length} open)
        </button>
        <button
          onClick={() => setTab('notifications')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
            tab === 'notifications' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Simulated Notifications ({sentNotifications.length})
        </button>
      </div>

      {tab === 'followups' && (
        followUps.length === 0 ? (
          <EmptyState icon={CalendarClock} title="No follow-ups queued" description="Follow-ups scheduled by the AI agent or reps appear here." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Lead</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Scheduled For</th>
                  <th className="px-4 py-3">Reason & Context</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {followUps.map((f) => (
                  <tr key={f._id}>
                    <td className="px-4 py-3">
                      <Link to={`/leads/${f.leadId?._id}`} className="font-medium text-indigo-600 hover:underline">
                        {f.leadId?.name || 'Lead'}
                      </Link>
                      <div className="text-[11px] text-slate-400">
                        {f.leadId?.consent?.optedOut ? 'Opted Out' : 'Consent Allowed'}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">{f.channel}</td>
                    <td className="px-4 py-3 tabular-nums">{new Date(f.scheduledFor).toLocaleString()}</td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="text-slate-800">{f.reason}</div>
                      {f.errorReason && <div className="text-[11px] text-rose-600 mt-0.5">{f.errorReason}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={f.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {['pending', 'failed'].includes(f.status) && !f.leadId?.consent?.optedOut && (
                        <button
                          onClick={() => handleRetry(f._id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] hover:bg-slate-50"
                        >
                          <RotateCw className="h-3 w-3" /> Trigger
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'escalations' && (
        escalations.length === 0 ? (
          <EmptyState icon={AlertOctagon} title="No human escalations" description="Complex queries, unauthorized discount requests, and AI fallbacks queue here." />
        ) : (
          <div className="space-y-4">
            {escalations.map((esc) => (
              <div key={esc._id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link to={`/leads/${esc.leadId?._id}`} className="text-sm font-semibold text-indigo-600 hover:underline">
                        {esc.leadId?.name || 'Customer'}
                      </Link>
                      <StatusBadge status={esc.status} />
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-600">
                        {esc.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1 font-medium">{esc.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {esc.status === 'open' && (
                      <button
                        onClick={() => handleAcceptEsc(esc._id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <UserCheck className="h-3.5 w-3.5" /> Accept Escalation
                      </button>
                    )}
                    {esc.status !== 'resolved' && (
                      <button
                        onClick={() => handleResolveEsc(esc._id, 'qualified')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 border border-slate-100">
                  <strong>AI Summary:</strong> {esc.aiSummary}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput[esc._id] || ''}
                    onChange={(e) => setNoteInput((prev) => ({ ...prev, [esc._id]: e.target.value }))}
                    placeholder="Add internal sales advisor note..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <button
                    onClick={() => handleAddEscNote(esc._id)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
                  >
                    Save Note
                  </button>
                </div>

                {(esc.internalNotes || []).length > 0 && (
                  <div className="space-y-1 text-xs text-slate-600">
                    {esc.internalNotes.map((n, i) => (
                      <div key={i} className="bg-slate-50 rounded px-2.5 py-1.5">
                        <strong>{n.authorName}:</strong> {n.content}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'notifications' && (
        <div className="space-y-3">
          {sentNotifications.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No simulated notifications dispatched yet" description="Click 'Execute Due Follow-ups Now' to process pending items." />
          ) : (
            sentNotifications.map((n) => (
              <div key={n._id} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-xs">
                <div className="font-semibold text-emerald-900">{n.notificationTitle}</div>
                <div className="text-emerald-800 mt-1">{n.notificationBody}</div>
                <div className="text-[11px] text-slate-500 mt-1">Executed: {new Date(n.executedAt).toLocaleString()}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
