import { useState } from 'react';
import { Bot, Cpu, Send, Sparkles, User } from 'lucide-react';
import { api } from '../lib/api';
import type {
  AssistantReply,
  RecoveryPlanWidgetPayload,
  RouteComparisonPayload,
  TransportOption,
  Trip,
} from '../types/domain';
import { Alert, Badge, Button, Card, Input, PageHeader } from '../components/ui/primitives';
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
      text: 'Hi! I am the Yasta AI Assistant powered by NitroStack MCP. Ask me to compare multi-modal routes, analyze a disruption, or check your trip budget.',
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Yasta AI"
        title="AI Travel Assistant"
        description="Compare multi-modal routes, analyse a disruption, or check your trip budget. Every reply runs live NitroStack MCP tools and renders interactive MCP widgets inline."
        icon={Bot}
        actions={<Badge tone="brand">NitroStack MCP Central Workflow</Badge>}
      />

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => sendPrompt(qp)}
            className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
          >
            <Sparkles className="h-3 w-3 text-brand-500" /> {qp}
          </button>
        ))}
      </div>

      {error && <Alert tone="error" title="Gemini AI Configuration / Request Error">{error}</Alert>}

      <Card className="flex max-h-[68vh] flex-col overflow-hidden p-0">
        <div className="flex-1 min-h-0 space-y-5 overflow-y-auto p-4 sm:p-5">
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={m.id}
                className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    isUser ? 'bg-ink-100 text-ink-500' : 'bg-brand-50 text-brand-600'
                  }`}
                >
                  {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </span>

                <div
                  className={`flex min-w-0 max-w-[88%] flex-col gap-3 ${
                    isUser ? 'items-end' : 'items-stretch'
                  }`}
                >
                  <div
                    className={`px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'rounded-2xl rounded-tr-md bg-brand-600 text-white shadow-[0_6px_18px_-10px_rgba(13,127,108,0.8)]'
                        : 'rounded-2xl rounded-tl-md border border-ink-200 bg-white text-ink-800 shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                    }`}
                  >
                    <div className="whitespace-pre-line">{m.text}</div>

                    {m.reply && m.reply.toolCalls.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-ink-200 pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-500">
                          <span className="font-semibold uppercase tracking-wider text-brand-600">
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
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-200 bg-ink-50 px-2.5 py-1.5 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <Cpu className="h-3.5 w-3.5 shrink-0 text-cyan-600" />
                                <span className="font-mono font-semibold text-brand-700">
                                  {tc.toolName}
                                </span>
                                <Badge tone={tc.status === 'error' ? 'rose' : 'emerald'}>
                                  {tc.status ?? 'success'}
                                </Badge>
                              </div>
                              <span className="min-w-[180px] flex-1 text-[11px] text-ink-500">
                                {tc.summary}
                              </span>
                              <span className="font-mono text-[11px] text-ink-400">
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
              </div>
            );
          })}

          {loading && (
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Bot className="h-4 w-4" />
              </span>
              <div className="flex items-center gap-2.5 rounded-2xl rounded-tl-md border border-ink-200 bg-white px-4 py-3 text-xs font-medium text-ink-500 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-500 motion-safe:animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-500 motion-safe:animate-bounce [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-500 motion-safe:animate-bounce [animation-delay:300ms]" />
                </span>
                Invoking NitroStack MCP tools…
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="border-t border-ink-200 bg-ink-50/70 p-3 sm:p-4"
        >
          <div className="flex items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Yasta (e.g. 'My flight was cancelled, find a train alternative')..."
            />
            <Button type="submit" disabled={loading || !input.trim()} className="shrink-0">
              <Send className="h-4 w-4" /> Send
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
