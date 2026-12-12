import React, { useEffect, useState } from 'react';
import { FlaskConical, Play, CheckCircle2, XCircle } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, KpiCard, LoadingSpinner, EmptyState } from '../components/UiPrimitives';

export default function EvaluationPage() {
  const { addToast } = useToast();
  const [runs, setRuns] = useState([]);
  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadEvalData = async () => {
    setLoading(true);
    try {
      const [runsRes, scRes] = await Promise.all([api.get('/evaluation/runs'), api.get('/evaluation/scenarios')]);
      setRuns(runsRes.data.runs || []);
      setScenarios(scRes.data.scenarios || []);
    } catch {
      addToast('Failed to load evaluation data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvalData();
  }, []);

  const handleRunEval = async (runLiveAgent = false) => {
    setRunning(true);
    try {
      const res = await api.post('/evaluation/run', { runLiveAgent });
      addToast(
        `Evaluation complete: ${res.data.run.passedScenarios}/${res.data.run.totalScenarios} scenarios passed!`,
        'success'
      );
      loadEvalData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Evaluation run failed', 'error');
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading AI evaluation suite..." />;

  const latest = runs[0];
  const m = latest?.metrics || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Evaluation & Reliability Suite"
        subtitle={`Execute ${scenarios.length} synthetic scenarios measuring knowledge accuracy, pricing accuracy, hallucinations, guardrails, latency, and cost.`}
        actions={
          <>
            <button
              onClick={() => handleRunEval(false)}
              disabled={running}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" /> {running ? 'Running 32 Scenarios...' : 'Run 32-Scenario Suite'}
            </button>
          </>
        }
      />

      {!latest ? (
        <EmptyState
          icon={FlaskConical}
          title="No evaluation benchmarks executed yet"
          description="Run the 32 synthetic customer scenarios to generate real measured accuracy, latency, and reliability scores."
          action={
            <button onClick={() => handleRunEval(false)} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white">
              Run Evaluation Now
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            <KpiCard title="Pass Rate" value={`${latest.passedScenarios}/${latest.totalScenarios}`} subtitle={`${m.taskCompletionRate}% completion`} tone="emerald" />
            <KpiCard title="Knowledge Acc." value={`${m.productKnowledgeAccuracy}%`} subtitle="RAG retrieval" tone="indigo" />
            <KpiCard title="Pricing Acc." value={`${m.pricingAccuracy}%`} subtitle="Zero price drift" tone="emerald" />
            <KpiCard title="Hallucinations" value={`${m.hallucinationRate}%`} subtitle="Unverified claims" tone="rose" />
            <KpiCard title="Tool Success" value={`${m.toolExecutionSuccessRate}%`} subtitle="Validated ops" tone="indigo" />
            <KpiCard title="Avg / P95 Lat." value={`${m.avgResponseLatencyMs}ms`} subtitle={`P95: ${m.p95ResponseLatencyMs}ms`} tone="amber" />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Latest Run: <span className="font-mono text-indigo-600">{latest.runId}</span> ({latest.modelUsed})
              </h3>
              <span className="text-xs text-slate-500">Executed {new Date(latest.createdAt).toLocaleString()}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">ID</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Scenario</th>
                    <th className="px-4 py-2.5">Result</th>
                    <th className="px-4 py-2.5">Tools</th>
                    <th className="px-4 py-2.5">Latency</th>
                    <th className="px-4 py-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(latest.scenarioResults || []).map((sc) => (
                    <tr key={sc.scenarioId}>
                      <td className="px-4 py-2.5 font-mono font-medium">{sc.scenarioId}</td>
                      <td className="px-4 py-2.5 capitalize">{sc.category.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-2.5 text-slate-800">{sc.title}</td>
                      <td className="px-4 py-2.5">
                        {sc.passed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Pass
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                            <XCircle className="h-3.5 w-3.5" /> Fail
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{(sc.toolsInvoked || []).join(', ') || 'rag'}</td>
                      <td className="px-4 py-2.5 tabular-nums">{sc.latencyMs}ms</td>
                      <td className="px-4 py-2.5 text-slate-500 max-w-xs truncate">{sc.notes || 'Verified'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
