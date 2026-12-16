'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Send, X } from 'lucide-react';
import { publicEnv } from '@/lib/env';
import { cn } from '@/lib/cn';

interface ChatAction {
  label: string;
  href: string;
  external?: boolean;
}

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  action?: ChatAction;
}

interface QuickPrompt {
  id: string;
  label: string;
  reply: string;
  action?: ChatAction;
}

const QUICK_PROMPTS: QuickPrompt[] = [
  {
    id: 'calc',
    label: 'How does the fabric consumption calculator work?',
    reply:
      'Enter garment measurements, fabric width (inch), and shrinkage percentages for each line. The server calculates exact woven meterage per piece and order totals in INR, with PDF and Excel downloads.',
    action: { label: 'Open fabric calculator', href: '/calculator' },
  },
  {
    id: 'formats',
    label: 'What file formats come with pattern blocks?',
    reply:
      'Digital pattern blocks include graded A0 and A4 PDF sheets, editable vector templates (AI / CDR), and Excel bill-of-materials measurement specs ready for cutting rooms.',
    action: { label: 'Browse patterns', href: '/patterns' },
  },
  {
    id: 'custom-job',
    label: 'How do I submit a custom drafting or grading job?',
    reply:
      'Upload your tech pack, sample measurements, or reference photos along with target fabric GSM and size range. Every enquiry receives a tracked Job ID reviewed by our pattern masters.',
    action: { label: 'Submit a job order', href: '/jobs/new' },
  },
  {
    id: 'print',
    label: 'Can I order printed brown-sheet patterns?',
    reply:
      'Yes. Selected pattern kits include an optional 90 GSM plotted brown-sheet print add-on couriered flat-folded with grainlines, notches, and seam allowances marked.',
    action: { label: 'View printable blocks', href: '/patterns?type=paid' },
  },
  {
    id: 'shop',
    label: 'How do studio apparel orders ship?',
    reply:
      'Combed cotton tees, Oxford shirts, kurtas, and studio workwear carry live variant stock and dispatch across India via tracked courier. You can view your order status anytime in your account.',
    action: { label: 'Open clothing store', href: '/shop' },
  },
];

function matchFreeTextReply(input: string): { reply: string; action?: ChatAction } {
  const q = input.toLowerCase();

  if (
    q.includes('calc') ||
    q.includes('consum') ||
    q.includes('metre') ||
    q.includes('fabric') ||
    q.includes('cost')
  ) {
    return { reply: QUICK_PROMPTS[0].reply, action: QUICK_PROMPTS[0].action };
  }
  if (
    q.includes('pdf') ||
    q.includes('cdr') ||
    q.includes('ai') ||
    q.includes('format') ||
    q.includes('pattern') ||
    q.includes('block')
  ) {
    return { reply: QUICK_PROMPTS[1].reply, action: QUICK_PROMPTS[1].action };
  }
  if (
    q.includes('job') ||
    q.includes('custom') ||
    q.includes('grad') ||
    q.includes('quote') ||
    q.includes('tech pack')
  ) {
    return { reply: QUICK_PROMPTS[2].reply, action: QUICK_PROMPTS[2].action };
  }
  if (q.includes('print') || q.includes('brown') || q.includes('plot') || q.includes('sheet')) {
    return { reply: QUICK_PROMPTS[3].reply, action: QUICK_PROMPTS[3].action };
  }
  if (
    q.includes('shop') ||
    q.includes('shirt') ||
    q.includes('kurta') ||
    q.includes('ship') ||
    q.includes('order')
  ) {
    return { reply: QUICK_PROMPTS[4].reply, action: QUICK_PROMPTS[4].action };
  }

  return {
    reply:
      'Our studio team can help with graded pattern blocks, fabric consumption studies, or bespoke drafting enquiries directly on WhatsApp.',
    action: {
      label: 'Message studio support',
      href: `https://wa.me/${publicEnv.whatsappNumber}`,
      external: true,
    },
  };
}

export function LandingChatbot() {
  const [open, setOpen] = React.useState(false);
  const [inputValue, setInputValue] = React.useState('');
  const [usedPrompts, setUsedPrompts] = React.useState<string[]>([]);
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Pick a quick question below or write your own enquiry.',
    },
  ]);

  const launcherRef = React.useRef<HTMLButtonElement | null>(null);
  const threadRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const msgSeqRef = React.useRef(0);

  // Only scroll to bottom after the user sends a message (keeps initial welcome top-aligned cleanly)
  React.useEffect(() => {
    if (!open || messages.length <= 1) return;
    const container = threadRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, open]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const sendMessage = (text: string, preset?: QuickPrompt) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const nextId = ++msgSeqRef.current;
    const userMsg: ChatMessage = {
      id: `u-${nextId}`,
      sender: 'user',
      text: trimmed,
    };

    const replyData = preset
      ? { reply: preset.reply, action: preset.action }
      : matchFreeTextReply(trimmed);

    const botMsg: ChatMessage = {
      id: `a-${nextId}`,
      sender: 'assistant',
      text: replyData.reply,
      action: replyData.action,
    };

    if (preset) {
      setUsedPrompts((prev) => (prev.includes(preset.id) ? prev : [...prev, preset.id]));
    }

    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    sendMessage(inputValue);
    setInputValue('');
  };

  const remainingPrompts = QUICK_PROMPTS.filter((p) => !usedPrompts.includes(p.id));
  const hasDraft = inputValue.trim().length > 0;

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end">
      {open && (
        <section
          aria-label="Garments One assistant chat"
          className="animate-g1-panel-in mb-3 flex max-h-[min(560px,calc(100vh-104px))] w-[392px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[10px] border border-line bg-paper shadow-[var(--shadow-floating)]"
        >
          {/* Header: Gold monkey on dark ink badge for crisp 12:1 contrast */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-on-dark-line bg-ink px-4 py-3 text-on-dark">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-ink-soft p-1">
                <Image
                  src="/chatbot-avatar.png"
                  alt=""
                  width={36}
                  height={36}
                  className="h-7 w-7 object-contain"
                />
              </div>
              <div>
                <h2 className="text-[15px] font-semibold leading-tight text-on-dark">
                  Garments One Desk
                </h2>
                <p className="mt-0.5 text-[12px] text-on-dark-muted">
                  Patterns, costing and custom jobs
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close chat assistant"
              onClick={() => {
                setOpen(false);
                launcherRef.current?.focus();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-[6px] text-on-dark-muted transition-colors duration-150 hover:bg-ink-soft hover:text-on-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          {/* Conversation thread */}
          <div
            ref={threadRef}
            className="flex-1 space-y-3 overflow-y-auto bg-cream p-4 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col gap-1.5',
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[90%] rounded-[6px] px-3.5 py-2.5 text-[14px] leading-relaxed',
                    msg.sender === 'user'
                      ? 'bg-ink text-on-dark'
                      : 'border border-line bg-paper text-ink'
                  )}
                >
                  <p>{msg.text}</p>
                  {msg.action && (
                    <div className="mt-2 border-t border-line pt-2">
                      {msg.action.external ? (
                        <a
                          href={msg.action.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[13px] font-medium text-gold-text underline underline-offset-4 hover:text-ink"
                        >
                          {msg.action.label}
                        </a>
                      ) : (
                        <Link
                          href={msg.action.href}
                          onClick={() => setOpen(false)}
                          className="text-[13px] font-medium text-gold-text underline underline-offset-4 hover:text-ink"
                        >
                          {msg.action.label}
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Ready-to-send text prompts */}
            {remainingPrompts.length > 0 && (
              <div className="pt-1">
                <p className="mb-2 text-[12px] font-medium text-muted">
                  {messages.length > 1 ? 'More questions' : 'Ready to send'}
                </p>
                <div className="flex flex-col items-stretch gap-1.5">
                  {remainingPrompts.map((prompt) => (
                    <button
                      key={prompt.id}
                      type="button"
                      onClick={() => sendMessage(prompt.label, prompt)}
                      className="rounded-[6px] border border-line bg-paper px-3 py-2 text-left text-[13px] font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
                    >
                      {prompt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input composer */}
          <form
            onSubmit={handleSubmit}
            className="flex shrink-0 items-center gap-2 border-t border-line bg-paper p-3"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask a question..."
              aria-label="Message Garments One assistant"
              className="h-11 flex-1 rounded-[6px] border border-line bg-paper px-3 text-[14px] text-ink placeholder:text-muted focus:border-ink focus:outline-2 focus-visible:outline-offset-2 focus:outline-gold"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={!hasDraft}
              className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                hasDraft
                  ? 'border-gold bg-gold text-ink hover:bg-gold-hover cursor-pointer'
                  : 'border-line bg-cream text-muted cursor-not-allowed'
              )}
            >
              <Send className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* High-contrast Ink + Gold Launcher Pill with Transparent Monkey Avatar */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Close chat assistant' : 'Open Garments One assistant'}
        className={cn(
          'group inline-flex h-14 items-center gap-2.5 rounded-full border-2 border-gold bg-ink pl-2.5 pr-4 text-on-dark shadow-[var(--shadow-floating)] transition-colors duration-150 hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer',
          open && 'h-12 w-12 justify-center p-0'
        )}
      >
        {open ? (
          <X className="h-5 w-5 text-gold" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-soft p-1 transition-transform duration-150 group-hover:scale-105">
              <Image
                src="/chatbot-avatar.png"
                alt=""
                width={36}
                height={36}
                className="h-8 w-8 object-contain"
              />
            </span>
            <span className="text-[14px] font-semibold tracking-[-0.01em] text-on-dark">
              Studio Desk
            </span>
          </>
        )}
      </button>
    </div>
  );
}
