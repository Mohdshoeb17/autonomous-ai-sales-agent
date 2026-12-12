import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, LoadingSpinner } from '../components/UiPrimitives';

export default function SettingsPage() {
  const { addToast } = useToast();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => setSettings(res.data.settings))
      .catch(() => addToast('Failed to load settings', 'error'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/settings', settings);
      setSettings(res.data.settings);
      addToast('Configurable scoring, discount policy, and AI settings saved!', 'success');
    } catch {
      addToast('Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) return <LoadingSpinner label="Loading configurable platform settings..." />;

  const w = settings.scoringWeights || {};
  const weightSum =
    Number(w.budgetCompatibility || 0) +
    Number(w.productInterest || 0) +
    Number(w.purchaseIntent || 0) +
    Number(w.careerGoals || 0) +
    Number(w.purchaseTimeline || 0) +
    Number(w.engagementLevel || 0);

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <PageHeader
        title="Platform & Qualification Settings"
        subtitle="Configure lead scoring weights, Hot/Warm thresholds, autonomous discount limits, and Gemini API resilience."
        actions={
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        }
      />

      {/* Lead Scoring Engine Config */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Lead Qualification Weights (0–100 Engine)</h3>
          <span className="text-xs font-mono text-slate-500">Current Sum: {weightSum} (normalized automatically)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
          {Object.entries(w).map(([key, val]) => (
            <div key={key}>
              <label className="block font-medium text-slate-700 capitalize mb-1">
                {key.replace(/([A-Z])/g, ' $1')}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={val}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    scoringWeights: { ...settings.scoringWeights, [key]: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Hot Lead Threshold (min score)</label>
            <input
              type="number"
              min={1}
              max={100}
              value={settings.temperatureThresholds?.hotMin ?? 80}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  temperatureThresholds: { ...settings.temperatureThresholds, hotMin: Number(e.target.value) },
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Warm Lead Threshold (min score)</label>
            <input
              type="number"
              min={0}
              max={99}
              value={settings.temperatureThresholds?.warmMin ?? 50}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  temperatureThresholds: { ...settings.temperatureThresholds, warmMin: Number(e.target.value) },
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </div>
        </div>
      </div>

      {/* Discount & AI Config */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">Discount Authorization Policy</h3>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Max Autonomous Discount (%)</label>
            <input
              type="number"
              min={0}
              max={50}
              value={settings.discountPolicy?.maxAutonomousPercent ?? 0}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  discountPolicy: { ...settings.discountPolicy, maxAutonomousPercent: Number(e.target.value) },
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Official Policy Statement</label>
            <textarea
              rows={3}
              value={settings.discountPolicy?.officialPolicyNote || ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  discountPolicy: { ...settings.discountPolicy, officialPolicyNote: e.target.value },
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">Gemini AI & Resilience Config</h3>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Primary Gemini Model</label>
            <input
              type="text"
              value={settings.aiConfig?.primaryModel || 'gemini-2.5-flash'}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  aiConfig: { ...settings.aiConfig, primaryModel: e.target.value },
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Timeout (ms)</label>
              <input
                type="number"
                value={settings.aiConfig?.timeoutMs ?? 20000}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    aiConfig: { ...settings.aiConfig, timeoutMs: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Max Retries</label>
              <input
                type="number"
                value={settings.aiConfig?.maxRetries ?? 2}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    aiConfig: { ...settings.aiConfig, maxRetries: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.aiConfig?.simulateApiFailure)}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  aiConfig: { ...settings.aiConfig, simulateApiFailure: e.target.checked },
                })
              }
            />
            <span className="font-medium text-amber-800">Simulate Gemini API Outage Globally (Scenario 6 Demo)</span>
          </label>
        </div>
      </div>
    </form>
  );
}
