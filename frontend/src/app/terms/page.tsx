import type { Metadata } from 'next';
import { PolicyPageLayout } from '@/components/layout/PolicyPageLayout';

export const metadata: Metadata = {
  title: 'Terms of Use',
  description: 'Terms governing use of Garments One patterns, calculators, custom jobs and store.',
};

export default function TermsPage() {
  return (
    <PolicyPageLayout
      title="Terms of Use"
      lastUpdated="10 December 2026"
      sections={[
        {
          heading: '1. Scope of service',
          body: [
            'Garments One provides digital garment pattern blocks, Excel measurement and costing templates, fabric estimation tools, custom pattern-making job enquiries and apparel store products.',
          ],
        },
        {
          heading: '2. Digital pattern licensing',
          body: [
            'Every free or paid pattern kit is licensed to a single user or studio for sample-room and garment manufacturing use. Redistribution, resale or sharing of source files (PDF, AI, CDR, XLSX) is prohibited.',
          ],
        },
        {
          heading: '3. Calculator estimates and custom jobs',
          body: [
            'Fabric consumption calculator figures are planning estimates only. Final bulk procurement should be verified against CAD markers, fabric shrinkage tests and roll width.',
            'Custom job order timelines and pricing are confirmed in writing after reviewing your submitted tech pack or measurement specifications.',
          ],
        },
      ]}
    />
  );
}
