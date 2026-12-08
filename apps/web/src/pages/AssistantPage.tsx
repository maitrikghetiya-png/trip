import { useState } from 'react';
import { Bot, Cpu, Send, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import type {
  AssistantReply,
  RecoveryPlanWidgetPayload,
  RouteComparisonPayload,
  TransportOption,
  Trip,
} from '../types/domain';
import { Alert, Badge, Button, Card, Input } from '../components/ui/primitives';
import { RouteComparisonWidget } from '../components/widgets/RouteComparisonWidget';
import { RecoveryPlanWidget } from '../components/widgets/RecoveryPlanWidget';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reply?: AssistantReply;
}

const QUICK_PROMPTS = [
  'My flight to Goa is cancelled. Find another way to reach Goa.',
  'My Paris to Amsterdam flight was cancelled — find recovery routes',
  'Compare train, flight, and bus from Paris to Amsterdam',
  'How is my trip budget looking?',
];

export function AssistantPage({
  activeTrip,
  onAddOptionToTrip,
  onTripUpdated,
}: {
  activeTrip?: Trip;
  onAddOptionToTrip: (opt: TransportOption) => Promise<void>;
  onTripUpdated: () => Promise<void>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I am the Yatra AI Assistant powered by NitroStack MCP. Ask me to compare multi-modal routes, analyze a disruption, or check your trip budget.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);

  const sendPrompt = async (promptText: string) => {
    if (!promptText.trim() || loading) return;
    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: promptText.trim(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const reply = await api.chatAssistant(promptText.trim(), activeTrip?.id, historyPayload);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply.message,
          reply,
        },
      ]);
      await onTripUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleApproveFromChat = async (
    msgId: string,
    payload: {
      planId: string;
      optionId: string;
      explicitUserApproval: boolean;
      approvedBy: string;
    }
  ) => {
    setApproving(true);
    try {
      await api.applyRecoveryPlan(payload);
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === msgId && m.reply?.widget?.type === 'recovery-plan') {
            return {
              ...m,
              reply: {
                ...m.reply,
                widget: {
                  ...m.reply.widget,
                  payload: {
                    ...(m.reply.widget.payload as RecoveryPlanWidgetPayload),
                    status: 'approved',
                  },
                },
              },
            };
          }
          return m;
        })
      );
      await onTripUpdated();
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#14213D] flex items-center gap-2">
            <Bot className="h-5 w-5 text-indigo-600" /> AI Travel Assistant
          </h2>
          <p className="text-xs text-[#64748B]">
            Executes live NitroStack MCP tools and renders interactive MCP widgets inline.
          </p>
        </div>
        <Badge tone="indigo">NitroStack MCP Central Workflow</Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => sendPrompt(qp)}
            className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs text-indigo-600 hover:bg-indigo-100 cursor-pointer"
          >
            <Sparkles className="h-3 w-3" /> {qp}
          </button>
        ))}
      </div>

      {error && <Alert tone="error" title="Gemini AI Configuration / Request Error">{error}</Alert>}

      <Card className="space-y-4 max-h-[65vh] overflow-y-auto">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`space-y-3 ${m.role === 'user' ? 'flex flex-col items-end' : ''}`}
          >
            <div
              className={`max-w-3xl rounded-2xl px-4 py-3 text-sm ${
                m.role === 'user'
                  ? 'bg-indigo-50 text-[#14213D]'
                  : 'border border-[#E2E8F0] bg-slate-50 text-[#14213D]'
              }`}
            >
              <div className="whitespace-pre-line">{m.text}</div>

              {m.reply && m.reply.toolCalls.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[#E2E8F0] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                    <span className="font-semibold uppercase tracking-wider text-indigo-600">
                      MCP Tool Activity ({m.reply.toolCalls.length} sequential calls)
                    </span>
                    {m.reply.discoveredToolsCount && (
                      <span>{m.reply.discoveredToolsCount} NitroStack tools discovered</span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {m.reply.toolCalls.map((tc, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Cpu className="h-3.5 w-3.5 text-cyan-600 shrink-0" />
                          <span className="font-mono font-semibold text-indigo-600">
                            {tc.toolName}
                          </span>
                          <Badge tone={tc.status === 'error' ? 'rose' : 'emerald'}>
                            {tc.status ?? 'success'}
                          </Badge>
                        </div>
                        <span className="text-[#64748B] text-[11px] flex-1 min-w-[180px]">
                          {tc.summary}
                        </span>
                        <span className="text-[#94A3B8] font-mono text-[11px]">
                          {tc.durationMs}ms
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {m.reply?.widget?.type === 'route-comparison' && (
              <RouteComparisonWidget
                payload={m.reply.widget.payload as RouteComparisonPayload}
                onSelectOption={activeTrip ? onAddOptionToTrip : undefined}
              />
            )}

            {m.reply?.widget?.type === 'recovery-plan' && (
              <RecoveryPlanWidget
                payload={m.reply.widget.payload as RecoveryPlanWidgetPayload}
                approving={approving}
                onApproveAndApply={(input) => handleApproveFromChat(m.id, input)}
              />
            )}
          </div>
        ))}

        {loading && (
          <div className="text-xs text-indigo-600 animate-pulse">
            Invoking NitroStack MCP tools...
          </div>
        )}
      </Card>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="flex gap-2"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Yatra (e.g. 'My flight was cancelled, find a train alternative')..."
        />
        <Button type="submit" disabled={loading || !input.trim()}>
          <Send className="h-4 w-4" /> Send
        </Button>
      </form>
    </div>
  );
}
