import { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type { FocusMode, MaterialItem } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface ChatWidgetProps {
  materials: MaterialItem[];
  purpose: string;
  focusMode: FocusMode;
}

const STARTER_PROMPTS = [
  'What should I do with the items in my list?',
  'How do I recycle a greasy pizza box?',
  'How should I dispose of old batteries safely?',
  'Is PET #1 safe to reuse for hot drinks?',
];

function renderSafeMessageText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={idx} className="h-2" />;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      return (
        <div key={idx} className="flex items-start gap-2 pl-0.5">
          <span className="text-[#16a34a] mt-0.5 shrink-0">•</span>
          <span>{trimmed.slice(2)}</span>
        </div>
      );
    }
    return <p key={idx}>{line}</p>;
  });
}

export function ChatWidget({ materials, purpose, focusMode }: ChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, messages, isSending]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || isSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setIsSending(true);

    const assistantId = `a-${Date.now()}`;
    let hasCreatedAssistantBubble = false;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          stream: true,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          context: {
            materials: materials.map((m) => ({
              name: m.name,
              category: m.category,
              quantity: m.quantity,
              unit: m.unit,
              condition: m.condition,
            })),
            purpose,
            focusMode,
          },
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload?.error || 'Could not get a response from the assistant.');
      }

      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith('data:')) continue;
            const raw = line.slice(5).trim();
            if (!raw || raw === '[DONE]') continue;
            const parsed = JSON.parse(raw) as { delta?: string; error?: string };
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.delta) {
              const chunk = parsed.delta;
              if (!hasCreatedAssistantBubble) {
                hasCreatedAssistantBubble = true;
                setMessages((prev) => [...prev, { id: assistantId, role: 'assistant', text: chunk }]);
              } else {
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + chunk } : m))
                );
              }
            }
          }
        }
      } else {
        const payload = await response.json();
        const replyMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          text: String(payload.reply || '').trim(),
        };
        setMessages((prev) => [...prev, replyMsg]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setIsSending(false);
    }
  }

  function handleReset() {
    setMessages([]);
    setError(null);
    setInput('');
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 no-print">
      {open ? (
        <section
          aria-label="ReLife Assistant Chat"
          className="w-[calc(100vw-2rem)] sm:w-[390px] h-[540px] max-h-[82vh] bg-white border border-[#e2e8e4] rounded-2xl shadow-xl flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3.5 bg-[#14532d] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">ReLife Assistant</div>
              <div className="text-[11px] text-white/75 truncate">
                Recycling, repair, sorting & reuse guide
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset conversation"
                  title="New chat"
                  className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {materials.length > 0 && (
            <div className="px-4 py-2 bg-[#edf4ef] border-b border-[#dce8df] text-[11px] text-[#14532d] truncate shrink-0">
              Context: {materials.length} item{materials.length === 1 ? '' : 's'} —{' '}
              {materials
                .slice(0, 3)
                .map((m) => m.name)
                .join(', ')}
              {materials.length > 3 ? ` +${materials.length - 3} more` : ''}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f8faf9]">
            {messages.length === 0 ? (
              <div className="space-y-4 py-1">
                <div className="bg-white border border-[#e2e8e4] rounded-xl p-3.5 text-xs text-[#43534b] leading-relaxed">
                  Ask how to sort tricky packaging, decode plastic resin numbers, repair household items, compost safely, or find practical uses for your logged materials.
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#6a7a72]">Quick questions</div>
                  <div className="flex flex-col gap-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="text-left px-3 py-2 text-xs font-medium text-[#111a16] bg-white border border-[#e2e8e4] rounded-lg hover:bg-[#edf4ef] hover:border-[#dce8df] cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed space-y-1 ${
                      msg.role === 'user'
                        ? 'bg-[#14532d] text-white'
                        : 'bg-white border border-[#e2e8e4] text-[#111a16]'
                    }`}
                  >
                    {msg.role === 'assistant' ? renderSafeMessageText(msg.text) : msg.text}
                  </div>
                </div>
              ))
            )}

            {isSending && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#e2e8e4] rounded-xl px-3.5 py-2.5 text-xs text-[#52625a] inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#16a34a]" aria-hidden="true" />
                  Thinking...
                </div>
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
                {error}
              </div>
            )}

            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3 bg-white border-t border-[#e2e8e4] flex items-end gap-2 shrink-0"
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about recycling, repair, or reuse..."
              className="flex-1 resize-none max-h-24 px-3 py-2 text-xs bg-[#f8faf9] border border-[#e2e8e4] rounded-lg text-[#111a16] placeholder:text-[#6a7a72] focus:outline-none focus:ring-2 focus:ring-[#14532d]/20 focus:border-[#14532d]"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message"
              className="p-2 rounded-lg bg-[#14532d] text-white hover:bg-[#114526] disabled:opacity-45 shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open ReLife Assistant chat"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#14532d] text-white text-xs font-semibold shadow-lg hover:bg-[#114526] cursor-pointer whitespace-nowrap"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          Ask ReLife
        </button>
      )}
    </div>
  );
}
