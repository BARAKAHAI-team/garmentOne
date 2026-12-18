'use client';

import * as React from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { parseDecimalInput } from '@/lib/calculator/format';
import type { PublicFieldDef } from '@/lib/calculator/types';

interface FieldRendererProps {
  field: PublicFieldDef;
  rawValue: string;
  error?: string;
  warning?: string;
  inputRef?: (el: HTMLElement | null) => void;
  onChange: (key: string, nextRaw: string) => void;
  onBlur: (key: string) => void;
  onEnterNext?: (key: string) => void;
}

export function FieldRenderer({
  field,
  rawValue,
  error,
  warning,
  inputRef,
  onChange,
  onBlur,
  onEnterNext,
}: FieldRendererProps) {
  const inputId = `calc-field-${field.key}`;
  const helpId = field.help ? `${inputId}-help` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const warningId = !error && warning ? `${inputId}-warn` : undefined;
  const describedBy = [errorId, warningId, helpId].filter(Boolean).join(' ') || undefined;

  if (field.type === 'toggle') {
    const checked = Boolean(parseDecimalInput(rawValue) ?? field.default ?? 0);
    return (
      <div className="flex items-start justify-between gap-4 py-2">
        <div className="min-w-0">
          <label htmlFor={inputId} className="block text-[14px] font-medium text-ink">
            {field.label}
          </label>
          {field.help && (
            <p id={helpId} className="mt-0.5 text-[13px] text-muted">
              {field.help}
            </p>
          )}
        </div>
        <button
          ref={inputRef}
          id={inputId}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-describedby={describedBy}
          onClick={() => {
            onChange(field.key, checked ? '0' : '1');
            onBlur(field.key);
          }}
          className={cn(
            'relative inline-flex h-7 w-12 shrink-0 items-center rounded-[6px] border-[1.5px] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
            checked ? 'border-ink bg-ink' : 'border-ink/45 bg-placeholder'
          )}
        >
          <span
            className={cn(
              'inline-block h-5 w-5 rounded-[4px] transition-transform duration-150',
              checked ? 'translate-x-6 bg-gold' : 'translate-x-0.5 bg-ink'
            )}
          />
          <span className="sr-only">{field.label}</span>
        </button>
      </div>
    );
  }

  if (field.type === 'integer') {
    const current = Math.max(0, Math.min(4, Math.trunc(parseDecimalInput(rawValue) ?? field.default ?? 0)));
    return (
      <div className="flex items-center justify-between gap-4 py-1.5">
        <div className="min-w-0">
          <label htmlFor={inputId} className="block text-[14px] font-medium text-ink">
            {field.label}
          </label>
          {field.help && (
            <p id={helpId} className="mt-0.5 text-[13px] text-muted">
              {field.help}
            </p>
          )}
          {error && (
            <p id={errorId} role="alert" className="mt-1 text-[13px] font-medium text-error">
              {error}
            </p>
          )}
        </div>
        <div className="inline-flex h-11 items-center rounded-[6px] border-[1.5px] border-ink/45 bg-cream-warm">
          <button
            type="button"
            aria-label={`Decrease ${field.label}`}
            disabled={current <= 0}
            onClick={() => {
              onChange(field.key, String(Math.max(0, current - 1)));
              onBlur(field.key);
            }}
            className="flex h-full w-11 items-center justify-center border-r border-ink/30 text-ink transition-colors duration-150 hover:bg-placeholder disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Minus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="numeric"
            value={rawValue}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            onChange={(e) => onChange(field.key, e.target.value)}
            onBlur={() => onBlur(field.key)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onEnterNext?.(field.key);
              }
            }}
            className="h-full w-12 bg-transparent text-center text-[15px] font-semibold text-ink tabular-nums focus:outline-none"
          />
          <button
            type="button"
            aria-label={`Increase ${field.label}`}
            disabled={current >= 4}
            onClick={() => {
              onChange(field.key, String(Math.min(4, current + 1)));
              onBlur(field.key);
            }}
            className="flex h-full w-11 items-center justify-center border-l border-ink/30 text-ink transition-colors duration-150 hover:bg-placeholder disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-[14px] font-medium text-ink">
          {field.label}
        </label>
        {!field.required && (
          <span className="text-[12px] text-muted">Optional</span>
        )}
      </div>

      <div
        className={cn(
          'flex h-12 w-full items-center overflow-hidden rounded-[6px] border-[1.5px] bg-cream-warm transition-[border-color] duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
          error ? 'border-error' : 'border-ink/45 focus-within:border-ink'
        )}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          inputMode="decimal"
          value={rawValue}
          placeholder={field.sample !== undefined ? String(field.sample) : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(e) => onChange(field.key, e.target.value)}
          onBlur={() => onBlur(field.key)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onEnterNext?.(field.key);
            }
          }}
          className="h-full w-full bg-transparent px-3 text-[16px] font-medium text-ink tabular-nums placeholder:text-muted/85 focus:outline-none"
        />
        {field.unit && (
          <span className="flex h-full items-center border-l border-ink/30 bg-placeholder px-3 text-[13px] font-semibold text-ink select-none">
            {field.unit}
          </span>
        )}
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-[13px] font-medium text-error">
          {error}
        </p>
      )}
      {!error && warning && (
        <p
          id={warningId}
          className="rounded-[6px] bg-gold-tint px-2.5 py-1.5 text-[13px] font-medium text-gold-text"
        >
          {warning}
        </p>
      )}
      {field.help && (
        <p id={helpId} className="text-[13px] text-muted">
          {field.help}
        </p>
      )}
    </div>
  );
}
