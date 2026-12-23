import type { Metadata } from 'next';
import { PolicyPageLayout } from '@/components/layout/PolicyPageLayout';

export const metadata: Metadata = {
  title: 'Terms of Use',
  description:
    'Terms governing use of Garment One Private Limited – R&D patterns, calculators, custom jobs and store.',
};

export default function TermsPage() {
  return (
    <PolicyPageLayout
      title="Terms of Use"
      lastUpdated="22 December 2026"
      sections={[
        {
          heading: '1. Scope of service',
          body: [
            'Garment One Private Limited – R&D provides digital garment pattern blocks, Excel measurement and costing templates, fabric estimation tools, custom pattern-making job enquiries and apparel store products.',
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
        {
          heading: '4. Brand identity, trademark and copyright',
          body: [
            'Garments One and Garment One Private Limited – R&D are proprietary brand identities. The name, logo, mascot mark, pattern blocks and website content are protected intellectual property and cannot be used, reproduced, or modified without prior written permission.',
          ],
        },
      ]}
    />
  );
}
