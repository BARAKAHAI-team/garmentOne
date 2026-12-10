import type { Metadata } from 'next';
import { PolicyPageLayout } from '@/components/layout/PolicyPageLayout';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy',
  description: 'Refund rules for digital downloads, custom job orders and physical garments.',
};

export default function RefundsPage() {
  return (
    <PolicyPageLayout
      title="Refund & Cancellation Policy"
      lastUpdated="10 December 2026"
      sections={[
        {
          heading: '1. Digital patterns and templates',
          body: [
            'Because digital pattern kits (PDF, AI, CDR, XLSX) are accessible immediately after payment, they are non-refundable once an order is confirmed. If a file is corrupted or incomplete, contact support with your Order ID for a corrected file.',
          ],
        },
        {
          heading: '2. Physical garments and brown-sheet prints',
          body: [
            'Unworn clothing items with original tags may be returned or exchanged within 7 days of delivery if there is a sizing defect or manufacturing fault. Printed brown-sheet pattern orders can be cancelled before dispatch.',
          ],
        },
        {
          heading: '3. Custom job orders',
          body: [
            'Custom pattern making and grading quotes are agreed prior to drafting. Cancellations after drafting starts are settled according to completed milestones.',
          ],
        },
      ]}
    />
  );
}
