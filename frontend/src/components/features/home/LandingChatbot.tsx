
'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Send, X } from 'lucide-react';
import { buildWhatsAppUrl } from '@/lib/env';
import { cn } from '@/lib/cn';
import { garmentQA } from '@/data/garmentQA';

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
    id: 'shop',
    label: 'Do you ship kurtas and shirts across India?',
    reply:
      'Yes. All ready-to-wear cotton cambric kurtas, 40s Oxford shirts, Tiruppur tees, and tailor aprons ship across India with tracked courier delivery.',
    action: { label: 'Open clothing shop', href: '/shop' },
  },
  {
    id: 'formats',
    label: 'Can I get paper pattern prints as well as PDF?',
    reply:
      'Yes. Download instant A4/A0 PDF, AI, CDR, and Excel size sheets, or add folded 90 GSM brown-sheet paper patterns couriered straight to your workshop or home.',
    action: { label: 'Browse patterns', href: '/patterns' },
  },
  {
    id: 'calc',
    label: 'How do I check 44-inch vs 58-inch cloth usage?',
    reply:
      'Open the Cloth Calculator, choose your garment measurements and cloth panna width (inch), and get exact metres, total cloth cost in ₹, and PDF/Excel summaries.',
    action: { label: 'Open cloth calculator', href: '/calculator' },
  },
  {
    id: 'custom-job',
    label: 'Can your masterji draft a custom boutique pattern?',
    reply:
      'Yes. Send your kurta or shirt sample photo and measurements to receive a Job ID and custom-graded pattern sheets for your chosen fabric.',
    action: { label: 'Request custom pattern', href: '/jobs/new' },
  },
];

function normalizeText(value: string): string[] {
  const stopWords = new Set([
    'what', 'how', 'can', 'could', 'do', 'does', 'is', 'are',
    'the', 'a', 'an', 'to', 'for', 'of', 'in', 'on', 'with',
    'and', 'or', 'my', 'we', 'i', 'you', 'our', 'should',
    'when', 'why', 'please', 'help', 'me', 'about', 'from',
    'it', 'this', 'that', 'there', 'be', 'after', 'before',
    'tell', 'explain', 'give', 'need', 'ways', 'way',
  ]);

  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(
      (word) => word.length > 1 && !stopWords.has(word)
    );
}

function calculateSimilarity(
  input: string,
  candidate: string
): number {
  const queryWords = new Set(normalizeText(input));
  const candidateWords = new Set(normalizeText(candidate));

  if (!queryWords.size || !candidateWords.size) {
    return 0;
  }

  const overlap = [...queryWords].filter((word) =>
    candidateWords.has(word)
  ).length;

  if (overlap === 0) {
    return 0;
  }

  const precision = overlap / queryWords.size;
  const recall = overlap / candidateWords.size;

  const f1 =
    (2 * precision * recall) / (precision + recall);

  return 0.65 * precision + 0.35 * f1;
}

function matchFreeTextReply(
  input: string
): { reply: string; action?: ChatAction } {
  const normalizedInput = input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Search all approved garment-industry questions.
  let bestMatch: (typeof garmentQA)[number] | undefined;
  let bestScore = 0;

  for (const item of garmentQA) {
    const normalizedQuestion = item.question
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Give exact question matches priority.
    if (normalizedInput === normalizedQuestion) {
      return { reply: item.answer };
    }

    const score = calculateSimilarity(
      input,
      item.question
    );

    if (score > bestScore) {
      bestScore = score;
      bestMatch = item;
    }
  }

  // Return an approved answer only when the match is sufficiently strong.
  if (bestMatch && bestScore >= 0.48) {
    return {
      reply: bestMatch.answer,
    };
  }

  // Check existing quick prompts if no approved Q&A matched.
  let bestPrompt: QuickPrompt | undefined;
  let bestPromptScore = 0;

  for (const prompt of QUICK_PROMPTS) {
    const score = calculateSimilarity(
      input,
      prompt.label
    );

    if (score > bestPromptScore) {
      bestPromptScore = score;
      bestPrompt = prompt;
    }
  }

  if (bestPrompt && bestPromptScore >= 0.48) {
    return {
      reply: bestPrompt.reply,
      action: bestPrompt.action,
    };
  }

  // Never invent an answer when information is unavailable.
  return {
    reply:
      'Our team can help you pick clothing sizes, choose garment patterns, or plan fabric quantities directly on WhatsApp.',
    action: {
      label: 'Chat on WhatsApp',
      href: buildWhatsAppUrl(
        'Hi Garments One team, I have a question about patterns, fabric calculation, or apparel.'
      ),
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
      text:
        'Hello! Welcome to Garment One. Ask me about garment manufacturing, production, quality, merchandising, fabric, or other garment-industry topics.',
    },
  ]);

  const launcherRef = React.useRef<HTMLButtonElement | null>(null);
  const threadRef = React.useRef<HTMLDivElement | null>(null);
  const msgSeqRef = React.useRef(0);

  React.useEffect(() => {
    if (!open || messages.length <= 1) return;

    const container = threadRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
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

  const sendMessage = (
    text: string,
    preset?: QuickPrompt
  ) => {
    const trimmed = text.trim();

    if (!trimmed) return;

    const nextId = ++msgSeqRef.current;

    const userMsg: ChatMessage = {
      id: `u-${nextId}`,
      sender: 'user',
      text: trimmed,
    };

    const replyData = preset
      ? {
          reply: preset.reply,
          action: preset.action,
        }
      : matchFreeTextReply(trimmed);

    const botMsg: ChatMessage = {
      id: `a-${nextId}`,
      sender: 'assistant',
      text: replyData.reply,
      action: replyData.action,
    };

    if (preset) {
      setUsedPrompts((prev) =>
        prev.includes(preset.id)
          ? prev
          : [...prev, preset.id]
      );
    }

    setMessages((prev) => [
      ...prev,
      userMsg,
      botMsg,
    ]);
  };

  const handleSubmit = (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (!inputValue.trim()) return;

    sendMessage(inputValue);
    setInputValue('');
  };

  const remainingPrompts = QUICK_PROMPTS.filter(
    (prompt) => !usedPrompts.includes(prompt.id)
  );

  const hasDraft = inputValue.trim().length > 0;

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end">
      {open && (
        <section
          aria-label="Garment One assistant chat"
          className="animate-g1-panel-in mb-3 flex max-h-[min(560px,calc(100vh-104px))] w-[392px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[10px] border border-line bg-paper shadow-[var(--shadow-floating)]"
        >
          {/* Chatbot header */}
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
                  Garment One Guide
                </h2>

                <p className="mt-0.5 text-[12px] text-on-dark-muted">
                  Your garment industry assistant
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
              <X
                className="h-5 w-5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Chat messages */}
          <div
            ref={threadRef}
            className="flex-1 space-y-3 overflow-y-auto bg-cream p-4 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col gap-1.5',
                  msg.sender === 'user'
                    ? 'items-end'
                    : 'items-start'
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

            {/* Quick prompts */}
            {remainingPrompts.length > 0 && (
              <div className="pt-1">
                <p className="mb-2 text-[12px] font-medium text-muted">
                  {messages.length > 1
                    ? 'More questions'
                    : 'Ready to send'}
                </p>

                <div className="flex flex-col items-stretch gap-1.5">
                  {remainingPrompts.map((prompt) => (
                    <button
                      key={prompt.id}
                      type="button"
                      onClick={() =>
                        sendMessage(prompt.label, prompt)
                      }
                      className="rounded-[6px] border border-line bg-paper px-3 py-2 text-left text-[13px] font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
                    >
                      {prompt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Message input */}
          <form
            onSubmit={handleSubmit}
            className="flex shrink-0 items-center gap-2 border-t border-line bg-paper p-3"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) =>
                setInputValue(e.target.value)
              }
              placeholder="Ask a garment-related question..."
              aria-label="Message Garment One assistant"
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
              <Send
                className="h-4 w-4"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>
          </form>
        </section>
      )}

      {/* Chatbot launcher */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={
          open
            ? 'Close chat assistant'
            : 'Open Garment One assistant'
        }
        className={cn(
          'group inline-flex h-14 items-center gap-2.5 rounded-full border-2 border-gold bg-ink pl-2.5 pr-4 text-on-dark shadow-[var(--shadow-floating)] transition-colors duration-150 hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer',
          open && 'h-12 w-12 justify-center p-0'
        )}
      >
        {open ? (
          <X
            className="h-5 w-5 text-gold"
            strokeWidth={1.75}
            aria-hidden="true"
          />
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
              Ask Garment One
            </span>
          </>
        )}
      </button>
    </div>
  );
}
