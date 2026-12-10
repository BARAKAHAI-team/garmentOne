import type { Metadata } from 'next';
import { PolicyPageLayout } from '@/components/layout/PolicyPageLayout';

export const metadata: Metadata = {
  title: 'Shipping Policy',
  description: 'Dispatch timelines and shipping rates for garments and brown-sheet pattern prints.',
};

export default function ShippingPage() {
  return (
    <PolicyPageLayout
      title="Shipping Policy"
      lastUpdated="10 December 2026"
      sections={[
        {
          heading: '1. Dispatch and delivery timelines',
          body: [
            'In-stock garments are dispatched within 2 business days. Printed brown-sheet pattern copies are plotted to order and dispatched within 2 to 3 business days via courier partners such as Shadowfax.',
            'Standard delivery across India takes 3 to 6 business days depending on your PIN code.',
          ],
        },
        {
          heading: '2. Shipping charges',
          body: [
            'Digital-only orders carry zero shipping charges. Orders containing physical garments or printed brown-sheet patterns carry a flat ₹80 shipping fee, waived when physical item subtotal is ₹1,500 or above.',
          ],
        },
        {
          heading: '3. Tracking',
          body: [
            'Once dispatched, the courier name and tracking number appear in Account > Orders.',
          ],
        },
      ]}
    />
  );
}
