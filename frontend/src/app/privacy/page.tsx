import type { Metadata } from 'next';
import { PolicyPageLayout } from '@/components/layout/PolicyPageLayout';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How Garments One handles account details, uploaded tech packs and order records.',
};

export default function PrivacyPage() {
  return (
    <PolicyPageLayout
      title="Privacy Policy"
      lastUpdated="10 December 2026"
      sections={[
        {
          heading: '1. Information we collect',
          body: [
            'When you sign in, submit a custom job enquiry or place an order, we collect your name, mobile number, email address, delivery address and any reference files you upload.',
          ],
        },
        {
          heading: '2. Confidentiality of uploaded files',
          body: [
            'Tech packs, sketches, size charts and sample photos uploaded through Custom Job Orders are used solely to review and execute your requested service.',
          ],
        },
        {
          heading: '3. Payments and cookies',
          body: [
            'Online payments are processed through Razorpay once live integration is enabled. Garments One does not store card numbers or UPI credentials on its servers.',
          ],
        },
      ]}
    />
  );
}
