'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/cn';

type CategoryChoice = 'men' | 'women' | 'kids' | 'activewear';

interface GarmentOptionCard {
  slug: string;
  name: string;
  subtitle: string;
  image: string;
}

const CATEGORY_CARDS: Array<{
  id: CategoryChoice;
  title: string;
  description: string;
  image: string;
  alt: string;
}> = [
  {
    id: 'men',
    title: 'Men',
    description: 'Shirts, T-shirts, pants and kurtas.',
    image: '/images/calc-male.jpg',
    alt: 'Tailored men’s cotton shirt and trousers on a studio mannequin',
  },
  {
    id: 'women',
    title: 'Women',
    description: 'Shirts, T-shirts, pants and kurtis.',
    image: '/images/calc-female.jpg',
    alt: 'Tailored women’s cotton kurta and trousers on a studio dress form',
  },
  {
    id: 'kids',
    title: 'Kids',
    description: 'Kids shirts, tees, shorts and frocks.',
    image: '/images/calc-kids.jpg',
    alt: 'Tailored kids’ cotton shirt and shorts set on a studio mannequin',
  },
  {
    id: 'activewear',
    title: 'Activewear',
    description: 'Performance tees, hoodies and track joggers.',
    image: '/images/calc-activewear.jpg',
    alt: 'Tailored athletic zip hoodie, performance tee and track joggers on a studio mannequin',
  },
];

const GARMENTS_BY_CATEGORY: Record<CategoryChoice, GarmentOptionCard[]> = {
  men: [
    {
      slug: 'shirt',
      name: 'Shirt',
      subtitle: 'Formal & casual woven shirt with collar, cuff, yoke and pocket options',
      image: '/images/prod-shirt.jpg',
    },
    {
      slug: 'tshirt',
      name: 'T-Shirt',
      subtitle: 'Single jersey crew-neck & oversized knit T-shirt consumption',
      image: '/images/prod-tshirt.jpg',
    },
    {
      slug: 'pant',
      name: 'Pant',
      subtitle: 'Pleated & flat-front chino or formal trouser meterage',
      image: '/images/prod-chinos.jpg',
    },
    {
      slug: 'kurta',
      name: 'Kurta',
      subtitle: 'Straight-cut cotton kurta with mandarin collar & side slits',
      image: '/images/prod-kurta.jpg',
    },
  ],
  women: [
    {
      slug: 'shirt',
      name: 'Shirt',
      subtitle: 'Tailored woven shirt with collar, cuff, yoke and contrast trims',
      image: '/images/prod-shirt.jpg',
    },
    {
      slug: 'tshirt',
      name: 'T-Shirt',
      subtitle: 'Combed cotton tee & boxy studio knit consumption',
      image: '/images/prod-heavy-tee.jpg',
    },
    {
      slug: 'pant',
      name: 'Pant',
      subtitle: 'Wide-leg trouser & relaxed studio pant consumption',
      image: '/images/prod-joggers.jpg',
    },
    {
      slug: 'kurti',
      name: 'Kurti & Tunic',
      subtitle: 'A-line & straight kurti with sleeve and placket variations',
      image: '/images/prod-tunic.jpg',
    },
  ],
  kids: [
    {
      slug: 'shirt',
      name: 'Kids Shirt',
      subtitle: 'Woven kids shirt block with collar, cuff and pocket options',
      image: '/images/prod-shirt.jpg',
    },
    {
      slug: 'tshirt',
      name: 'Kids T-Shirt',
      subtitle: 'Soft cotton jersey crew-neck & everyday kids tee',
      image: '/images/prod-tshirt.jpg',
    },
    {
      slug: 'pant',
      name: 'Kids Shorts & Pant',
      subtitle: 'Elasticated waist shorts and everyday kids trousers',
      image: '/images/prod-chinos.jpg',
    },
  ],
  activewear: [
    {
      slug: 'tshirt',
      name: 'Performance Tee',
      subtitle: 'Athletic raglan & dry-fit jersey tee fabric consumption',
      image: '/images/prod-heavy-tee.jpg',
    },
    {
      slug: 'pant',
      name: 'Track Joggers',
      subtitle: 'Fleece & French terry track pant with cuff and pocket trim',
      image: '/images/prod-joggers.jpg',
    },
    {
      slug: 'shirt',
      name: 'Training Overshirt / Jacket',
      subtitle: 'Structured zip-front or button athletic overshirt block',
      image: '/images/prod-shirt.jpg',
    },
  ],
};

export function CalculatorOnboardingModal({
  open,
  onOpenChange,
  availableGarments,
  onSelectGarment,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableGarments: Array<{ slug: string; name: string }>;
  onSelectGarment: (slug: string) => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryChoice | null>(null);
  const availableSlugs = new Set(availableGarments.map((g) => g.slug));

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSelectedCategory(null);
    }
    onOpenChange(nextOpen);
  };

  const activeCategoryTitle = selectedCategory
    ? CATEGORY_CARDS.find((c) => c.id === selectedCategory)?.title ?? ''
    : '';

  return (
    <Modal
      open={open}
      onOpenChange={handleClose}
      title={!selectedCategory ? 'Select category' : `${activeCategoryTitle} garments`}
      description={
        !selectedCategory
          ? 'Choose Men, Women, Kids, or Activewear to pick a garment type and start calculating fabric consumption.'
          : 'Select a garment block to open the fabric consumption calculator.'
      }
      maxWidthClassName="max-w-[780px]"
    >
      {!selectedCategory ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {CATEGORY_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => setSelectedCategory(card.id)}
              className="group flex flex-col overflow-hidden rounded-[10px] border border-line bg-paper text-left transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-line bg-placeholder">
                <Image
                  src={card.image}
                  alt={card.alt}
                  fill
                  sizes="(max-width: 640px) 100vw, 360px"
                  className="object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-1 items-center justify-between gap-3 p-3.5">
                <div>
                  <h3 className="text-[17px] font-black tracking-[-0.02em] text-ink transition-colors group-hover:text-gold-text">
                    {card.title}
                  </h3>
                  <p className="mt-0.5 text-[12px] text-muted">{card.description}</p>
                </div>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-cream text-ink transition-colors group-hover:border-ink group-hover:bg-gold">
                  <ArrowRight className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            Back to category selection
          </button>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {GARMENTS_BY_CATEGORY[selectedCategory].map((garment, idx) => {
              const isAvailable = availableSlugs.has(garment.slug);
              return (
                <button
                  key={`${garment.slug}-${idx}`}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => {
                    if (!isAvailable) return;
                    onSelectGarment(garment.slug);
                    handleClose(false);
                  }}
                  className={cn(
                    'group flex flex-col overflow-hidden rounded-[8px] border bg-paper text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                    isAvailable
                      ? 'border-line hover:border-ink cursor-pointer'
                      : 'border-line/70 opacity-75 cursor-not-allowed'
                  )}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-line bg-placeholder">
                    <Image
                      src={garment.image}
                      alt={garment.name}
                      fill
                      sizes="(max-width: 640px) 100vw, 340px"
                      className={cn(
                        'object-cover transition-transform duration-300 ease-out',
                        isAvailable && 'group-hover:scale-[1.04]'
                      )}
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[16px] font-bold text-ink">{garment.name}</h3>
                      {!isAvailable && (
                        <span className="rounded-[4px] border border-line bg-cream px-2 py-0.5 text-[11px] font-semibold text-muted">
                          Coming soon
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex-1 text-[12px] leading-[1.45] text-muted">
                      {garment.subtitle}
                    </p>
                    {isAvailable && (
                      <span className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-gold-text group-hover:text-ink">
                        Open calculator
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
