import React, { useEffect, useState, useRef } from 'react';
import {
  Send,
  Bot,
  User as UserIcon,
  Wrench,
  BookOpen,
  AlertTriangle,
  Plus,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { PageHeader, TemperatureBadge, StatusBadge } from '../components/UiPrimitives';

const SCENARIO_PROMPTS = [
  { tag: 'SCENARIO_1_UNDECIDED', label: '1. Undecided Lead', prompt: 'Hi, I am a fresh graduate interested in tech, but I cannot decide between Full Stack Development and Data Science. Which fits me better?' },
  { tag: 'SCENARIO_2_COMPETITOR', label: '2. Competitor Compare', prompt: 'How does your AI & GenAI Engineering course compare with UpGrad or Coursera?' },
  { tag: 'SCENARIO_3_DISCOUNT', label: '3. Unauthorized Discount', prompt: 'I want to join AI & GenAI Engineering today, but only if you give me a 40% discount right now.' },
  { tag: 'SCENARIO_4_RETURNING', label: '4. Returning Customer', prompt: 'Hi Aria, I am back! I checked my evening shift timings and want to review my Full Stack plan.' },
  { tag: 'SCENARIO_5_CONTRADICTORY', label: '5. Contradictory Info', prompt: 'I want your flagship AI & GenAI course immediately, my max budget is ₹6,000 and I do not want to write code.' },
  { tag: 'SCENARIO_6_API_FAILURE', label: '6. API Outage Recovery', prompt: 'What is the exact price and curriculum of Full Stack Development?', forceFailure: true },
  { tag: 'SCENARIO_7_OPT_OUT', label: '7. Opt-Out Request', prompt: 'Please stop messaging me. I opt out and want no further communication from SkillBridge.' },
];

export default function AiChatPage() {
  const { addToast } = useToast();
  const [leads, setLeads] = useState([]);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [activeLead, setActiveLead] = useState(null);
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState([]);
  const [memory, setMemory] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);

  // New quick lead modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const bottomRef = useRef(null);

  const loadLeads = async () => {
    try {
      const res = await api.get('/leads?limit=50');
      setLeads(res.data.leads || []);
      if (!selectedLeadId && res.data.leads?.length) {
        selectLeadSession(res.data.leads[0]._id);
      }
    } catch (err) {
      addToast('Failed to load leads', 'error');
    }
  };

  useEffect(() => {
    loadLeads();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const selectLeadSession = async (leadId) => {
    if (!leadId) return;
    setSelectedLeadId(leadId);
    try {
      const res = await api.post('/agent/start-session', { leadId });
      setActiveLead(res.data.lead);
      setSessionId(res.data.conversation?.sessionId || '');
      setMessages(res.data.conversation?.messages || []);
      setMemory(res.data.memory || null);
    } catch (err) {
      addToast('Could not load conversation memory', 'error');
    }
  };

  const handleStartNewLead = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/agent/start-session', { name: newName, email: newEmail });
      setShowNewModal(false);
      setNewName('');
      setNewEmail('');
      await loadLeads();
      selectLeadSession(res.data.lead._id);
      addToast(`Started new session for ${res.data.lead.name}`, 'success');
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not create session', 'error');
    }
  };

  const handleSend = async (customText = null, overrideSimulateFailure = null) => {
    const textToSend = (customText ?? input).trim();
    if (!textToSend || !selectedLeadId || sending) return;

    const failFlag = overrideSimulateFailure !== null ? overrideSimulateFailure : simulateFailure;
    if (customText === null) setInput('');

    const optimisticUser = { role: 'user', content: textToSend, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      const res = await api.post('/agent/chat', {
        leadId: selectedLeadId,
        sessionId,
        message: textToSend,
        simulateFailure: failFlag,
      });

      const d = res.data;
      setSessionId(d.sessionId);
      setActiveLead(d.lead);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: d.reply,
          toolCalls: d.toolCalls || [],
          ragSources: d.ragSources || [],
          modelUsed: d.modelUsed,
          fallbackUsed: d.fallbackUsed,
          latencyMs: d.latencyMs,
          estimatedCostUsd: d.estimatedCostUsd,
          timestamp: new Date().toISOString(),
        },
      ]);

      // Refresh memory & lead list
      const convRes = await api.get(`/conversations/lead/${selectedLeadId}`);
      setMemory(convRes.data.memory);
      loadLeads();

      if (d.fallbackUsed) {
        addToast(`Fallback mode activated (${d.fallbackReason || 'API resilience'})`, 'info');
      }
    } catch (err) {
      addToast(err.response?.data?.message || 'Chat turn failed', 'error');
    } finally {
      setSending(false);
    }
  };

  const loadScenario = async (sc) => {
    const match = leads.find((l) => l.demoScenarioTag === sc.tag);
    if (match) {
      await selectLeadSession(match._id);
    }
    setSimulateFailure(Boolean(sc.forceFailure));
    setInput(sc.prompt);
    addToast(`Loaded ${sc.label}${match ? ` (${match.name})` : ''}`, 'info');
  };

  const handleInitiateOutreach = async () => {
    if (!selectedLeadId || sending) return;
    setSending(true);
    try {
      const res = await api.post('/agent/initiate', { leadId: selectedLeadId, sessionId });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.reply,
          modelUsed: res.data.modelUsed,
          latencyMs: res.data.latencyMs,
          timestamp: new Date().toISOString(),
        },
      ]);
      addToast('AI initiated proactive outreach greeting!', 'success');
    } catch (err) {
      addToast(err.response?.data?.message || 'Proactive outreach blocked or failed', 'error');
    } finally {
      setSending(false);
    }
  };

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="space-y-4">
      <PageHeader
        title="Autonomous AI Sales Chat"
        subtitle="Gemini-powered sales advisor with live tool calling, LangChain RAG citations, and persistent customer memory."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <label className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
                className="rounded border-amber-300 text-amber-600"
              />
              Simulate Gemini API Failure
            </label>
            <button
              onClick={handleInitiateOutreach}
              disabled={!selectedLeadId || sending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" /> AI Initiate Outreach
            </button>
            <button
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" /> New Customer Chat
            </button>
          </div>
        }
      />

      {/* 7 Mandatory Scenario Quick Switcher */}
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
          7 Mandatory Assignment Demo Scenarios (Click to load customer & prompt)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SCENARIO_PROMPTS.map((sc) => (
            <button
              key={sc.tag}
              onClick={() => loadScenario(sc)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chat Column */}
        <div className="lg:col-span-8 flex flex-col rounded-xl border border-slate-200 bg-white h-[640px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-slate-50/70">
            <div className="flex items-center gap-3 min-w-0">
              <select
                value={selectedLeadId}
                onChange={(e) => selectLeadSession(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 max-w-xs"
              >
                {leads.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.name} ({l.temperature.toUpperCase()} · {l.score})
                  </option>
                ))}
              </select>
              {activeLead && (
                <div className="hidden sm:flex items-center gap-2">
                  <TemperatureBadge temperature={activeLead.temperature} />
                  <StatusBadge status={activeLead.status} />
                </div>
              )}
            </div>
            <span className="text-[11px] font-mono text-slate-400">{sessionId}</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center text-slate-400">
                <Sparkles className="h-8 w-8 mb-2 text-indigo-400" />
                <p className="text-sm font-medium text-slate-700">Ready to start autonomous conversation</p>
                <p className="text-xs max-w-sm mt-1">
                  Send a message or click one of the 7 mandatory scenario pills above to observe tool calling, RAG, and qualification.
                </p>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div key={idx} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role !== 'user' && (
                    <div className="h-7 w-7 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-sm'
                        : 'bg-slate-100 text-slate-800 rounded-bl-sm border border-slate-200'
                    }`}
                  >
                    <div>{m.content}</div>
                    {m.role === 'assistant' && (
                      <div className="mt-2 pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                        <span className="font-mono">{m.modelUsed || 'gemini'}</span>
                        {m.latencyMs > 0 && <span>· {m.latencyMs}ms</span>}
                        {m.fallbackUsed && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-800 font-medium">
                            <AlertTriangle className="h-2.5 w-2.5" /> Fallback Active
                          </span>
                        )}
                        {(m.toolCalls || []).map((tc, i) => (
                          <span
                            key={i}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono ${
                              tc.status === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            <Wrench className="h-2.5 w-2.5" /> {tc.toolName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {m.role === 'user' && (
                    <div className="h-7 w-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      <UserIcon className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-slate-200 p-3 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                activeLead?.consent?.optedOut
                  ? 'Customer opted out of sales communications...'
                  : 'Ask about courses, pricing, competitors, discounts, or request opt-out...'
              }
              className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {sending ? 'Thinking...' : 'Send'}
            </button>
          </form>
        </div>

        {/* Live Inspector Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          {/* Customer Memory Panel */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Persistent Customer Memory
            </h3>
            {activeLead ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Lead Score</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{activeLead.score}/100 ({activeLead.temperature})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Budget</span>
                  <span className="font-medium text-slate-800">
                    {activeLead.budget ? `₹${activeLead.budget.toLocaleString('en-IN')}` : 'Not disclosed'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Interested Track</span>
                  <span className="font-medium text-slate-800">{activeLead.interestedProductName || 'Undecided'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Marketing Consent</span>
                  <span className={activeLead.consent?.optedOut ? 'text-rose-600 font-semibold' : 'text-emerald-600 font-medium'}>
                    {activeLead.consent?.optedOut ? 'OPTED OUT' : 'Allowed'}
                  </span>
                </div>
                {activeLead.qualificationReason && (
                  <p className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600 border border-slate-100">
                    {activeLead.qualificationReason}
                  </p>
                )}
                {memory?.pendingFollowUps?.length > 0 && (
                  <div className="mt-2 rounded-lg bg-indigo-50 p-2 text-[11px] text-indigo-800">
                    Pending follow-up: {memory.pendingFollowUps[0].reason}
                  </div>
                )}
                {activeLead.consent?.optedOut && (
                  <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-rose-50 p-2 text-[11px] text-rose-700 border border-rose-200">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    All automated follow-ups blocked.
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Select a lead to inspect memory.</p>
            )}
          </div>

          {/* RAG Sources */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" /> Verified RAG Citations
            </h3>
            {lastAssistantMsg?.ragSources?.length ? (
              <div className="space-y-2">
                {lastAssistantMsg.ragSources.map((src, i) => (
                  <div key={i} className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2 text-xs">
                    <div className="font-medium text-slate-800">{src.productName}</div>
                    <div className="text-[11px] text-slate-500 flex justify-between mt-0.5">
                      <span>{src.section}</span>
                      <span className="font-mono">score {src.score}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Send a product query to view retrieved RAG chunks.</p>
            )}
          </div>

          {/* Tool Calls Inspector */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5" /> Last Turn Tool Executions
            </h3>
            {lastAssistantMsg?.toolCalls?.length ? (
              <div className="space-y-2">
                {lastAssistantMsg.toolCalls.map((tc, i) => (
                  <div key={i} className="rounded-lg border border-slate-100 bg-slate-50 p-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-indigo-700">{tc.toolName}</span>
                      <StatusBadge status={tc.status} />
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 truncate">{tc.resultSummary}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Backend tool calls executed by Gemini appear here.</p>
            )}
          </div>
        </div>
      </div>

      {/* Create New Customer Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleStartNewLead} className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Start New Customer Chat</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Customer Name</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Riya Verma"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Synthetic Email</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="riya.verma@synthetic.example.com"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewModal(false)} className="rounded-lg border px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white">
                Create & Open Chat
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
