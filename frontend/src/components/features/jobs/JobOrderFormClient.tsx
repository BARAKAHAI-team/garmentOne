'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Upload, X } from 'lucide-react';
import { AuthGate } from '@/components/features/auth/AuthGate';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { JOB_UPLOAD_CONFIG } from '@/lib/config';
import { buildWhatsAppUrl } from '@/lib/env';
import { submitJobOrder } from '@/lib/data';
import { formatFileSize } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { JobOrder, JobServiceType } from '@/types';

const jobSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  phone: z.string().trim().min(10, 'Enter a valid phone or WhatsApp number.'),
  email: z.string().trim().email('Enter a valid email address.'),
  service: z.enum(
    ['Pattern making', 'Garment design', 'Fabric consumption', 'Pattern grading', 'Other'],
    { message: 'Select a service.' }
  ),
  description: z
    .string()
    .trim()
    .min(15, 'Provide at least 15 characters describing garment type, fabric and requirements.'),
});

type JobFormValues = z.infer<typeof jobSchema>;

const SERVICE_OPTIONS: Array<{ value: JobServiceType; label: string }> = [
  { value: 'Pattern making', label: 'Pattern making' },
  { value: 'Garment design', label: 'Garment design' },
  { value: 'Fabric consumption', label: 'Fabric consumption' },
  { value: 'Pattern grading', label: 'Pattern grading' },
  { value: 'Other', label: 'Other' },
];

const HOW_IT_WORKS = [
  'Submit your requirement and reference files.',
  'Receive a unique Job ID for tracking.',
  'Our team reviews the details and contacts you.',
  'Finalise scope, pricing and delivery timeline.',
];

function validateFileExtension(name: string): boolean {
  const lower = name.toLowerCase();
  return JOB_UPLOAD_CONFIG.allowedExtensions.some((ext) => lower.endsWith(ext));
}

function JobOrderFormContent() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [submittedJob, setSubmittedJob] = useState<JobOrder | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<JobFormValues>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
      email: user?.email ?? '',
      service: 'Pattern making',
      description: '',
    },
  });

  useEffect(() => {
    if (!user) return;
    form.reset({
      name: user.name,
      phone: user.phone,
      email: user.email,
      service: form.getValues('service'),
      description: form.getValues('description'),
    });
  }, [user, form]);

  const appendFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    setFileError(null);
    const next = [...files];
    for (const file of Array.from(incoming)) {
      if (next.length >= JOB_UPLOAD_CONFIG.maxFiles) {
        setFileError(`Maximum ${JOB_UPLOAD_CONFIG.maxFiles} files allowed.`);
        break;
      }
      if (!validateFileExtension(file.name)) {
        setFileError(
          `Unsupported file "${file.name}". Allowed: PDF, JPG, PNG, XLSX, XLS, DOC, DOCX.`
        );
        continue;
      }
      if (file.size > JOB_UPLOAD_CONFIG.maxSizeBytes) {
        setFileError(`"${file.name}" exceeds the 10 MB per-file limit.`);
        continue;
      }
      const duplicate = next.some((f) => f.name === file.name && f.size === file.size);
      if (!duplicate) {
        next.push(file);
      }
    }
    setFiles(next);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
    setFileError(null);
  };

  const onSubmit = async (values: JobFormValues) => {
    setSubmitting(true);
    try {
      const created = await submitJobOrder({
        name: values.name,
        phone: values.phone,
        email: values.email,
        service: values.service,
        description: values.description,
        attachments: files.map((f) => ({
          name: f.name,
          sizeBytes: f.size,
          mimeType: f.type || 'application/octet-stream',
        })),
        files,
      });
      setSubmittedJob(created);
      form.reset({
        name: values.name,
        phone: values.phone,
        email: values.email,
        service: 'Pattern making',
        description: '',
      });
      setFiles([]);
      showToast(`Job enquiry ${created.jobNumber} submitted.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit enquiry. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappUrl = buildWhatsAppUrl(
    submittedJob
      ? `Hi Garments One team, I just submitted job enquiry ${submittedJob.jobNumber} (${submittedJob.service}) and would like to discuss it.`
      : 'Hi Garments One team, I would like to enquire about a custom pattern or garment job order.'
  );

  if (submittedJob) {
    return (
      <div className="mx-auto max-w-2xl rounded-[6px] border border-line bg-white p-6 md:p-8">
        <p className="text-[13px] font-bold text-muted">Enquiry logged</p>
        <h2 className="mt-2 text-[28px] font-black tracking-[-0.02em] text-ink">
          Job ID: {submittedJob.jobNumber}
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          Our technical team will review your {submittedJob.service.toLowerCase()} brief and reference files, then follow up on WhatsApp or email within one business day to confirm scope and turnaround.
        </p>

        {submittedJob.attachments.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[13px] font-bold text-ink">Attached files</p>
            <ul className="mt-2 space-y-1 text-[13px] text-muted">
              {submittedJob.attachments.map((file, idx) => (
                <li key={`${file.name}-${idx}`}>
                  {file.url ? (
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-gold-text underline underline-offset-4 hover:text-ink"
                    >
                      {file.name}
                    </a>
                  ) : (
                    file.name
                  )}{' '}
                  ({formatFileSize(file.sizeBytes)})
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/account/jobs/${submittedJob.id}`} className={buttonClasses({ variant: 'primary' })}>
            Track job status
          </Link>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ variant: 'secondary' })}
          >
            Chat on WhatsApp
          </a>
          <Button variant="secondary" onClick={() => setSubmittedJob(null)}>
            Submit another enquiry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: form */}
      <div className="rounded-[6px] border border-line bg-white p-6 lg:col-span-7">
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Your name"
              placeholder="Full name"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
            <Input
              label="Phone / WhatsApp"
              placeholder="+91 98201 44510"
              error={form.formState.errors.phone?.message}
              {...form.register('phone')}
            />
            <Input
              label="Email address"
              type="email"
              placeholder="name@company.com"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
            <Select
              label="Service required"
              options={SERVICE_OPTIONS}
              error={form.formState.errors.service?.message}
              {...form.register('service')}
            />
          </div>

          <Textarea
            label="Garment details and requirements"
            placeholder="Describe garment type, fabric GSM, size range, target fit, seam allowances and estimated order quantity."
            error={form.formState.errors.description?.message}
            {...form.register('description')}
          />

          {/* File upload area */}
          <div>
            <label className="mb-1.5 block text-[13px] font-bold text-ink">
              Reference files (tech pack, sketch, measurement sheet)
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                appendFiles(e.dataTransfer.files);
              }}
                className={cn(
                  'rounded-[6px] border border-dashed p-5 text-center transition-colors duration-150',
                  dragging ? 'border-ink bg-cream' : 'border-line bg-paper'
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={JOB_UPLOAD_CONFIG.acceptAttribute}
                  onChange={(e) => {
                    appendFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="sr-only"
                  id="job-file-input"
                />
                <Upload className="mx-auto h-5 w-5 text-muted" strokeWidth={1.5} aria-hidden="true" />
                <p className="mt-2 text-[15px] text-ink">
                  Drag files here or{' '}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-medium text-gold-text underline underline-offset-4 cursor-pointer"
                  >
                    choose from device
                  </button>
                </p>
                <p className="mt-1 text-[13px] text-muted tabular-nums">
                  PDF, JPG, PNG, XLSX, XLS, DOC, DOCX, up to 10 MB per file, maximum 5 files
                </p>
              </div>

            {fileError && (
              <p role="alert" className="mt-2 text-[12px] font-medium text-error">
                {fileError}
              </p>
            )}

            {files.length > 0 && (
              <ul className="mt-3 divide-y divide-line rounded-[4px] border border-line bg-cream">
                {files.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-[13px]"
                  >
                    <span className="truncate font-medium text-ink">
                      {file.name}{' '}
                      <span className="text-muted">({formatFileSize(file.size)})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      aria-label={`Remove ${file.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] text-muted hover:text-error cursor-pointer"
                    >
                      <X className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Submitting enquiry...' : 'Submit job enquiry'}
          </Button>
        </form>
      </div>

      {/* Right: how it works */}
      <aside className="space-y-4 lg:col-span-5">
        <div className="rounded-[10px] border border-line bg-cream p-6 text-ink">
          <h2 className="font-heading-line text-ink">
            How it works
          </h2>
          <ol className="mt-5 divide-y divide-line border-y border-line">
            {HOW_IT_WORKS.map((step, idx) => (
              <li key={step} className="flex items-start gap-3 py-3.5 text-[15px] text-ink">
                <span className="font-medium text-gold-text tabular-nums">
                  {idx + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="mt-6 border-t border-line pt-5">
            <p className="text-[13px] text-muted">
              Prefer discussing specifications directly before uploading files?
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses({ variant: 'primary', size: 'sm', className: 'mt-3' })}
            >
              WhatsApp support
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function JobOrderFormClient() {
  return (
    <AuthGate
      title="Sign in to submit a job order"
      description="Sign in with Google so your custom pattern, design or costing enquiry is linked to your account and Job ID."
    >
      <JobOrderFormContent />
    </AuthGate>
  );
}
