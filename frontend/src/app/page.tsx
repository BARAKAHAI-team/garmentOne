import Listing from '@/components/journal/listing';
export const metadata = { alternates: { canonical: '/journal' } };
export default function Home() {
  return <Listing params={{}} home />;
}
