import Listing, { type Params } from '@/components/journal/listing';
type Props = { searchParams: Promise<Params> };
export async function generateMetadata({ searchParams }: Props) {
  const { kind, q } = await searchParams;
  return {
    title: kind === 'news' ? 'Industry News' : kind === 'blog' ? 'Blog' : 'Industry Journal',
    description: 'Garment industry news, production guides and textile market rates.',
    alternates: { canonical: kind === 'news' || kind === 'blog' ? '/journal?kind=' + kind : '/journal' },
    robots: q ? { index: false, follow: true } : undefined,
  };
}
export default async function Journal({ searchParams }: Props) {
  return <Listing params={await searchParams} />;
}
