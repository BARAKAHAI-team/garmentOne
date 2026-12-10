import type { MarketRate, Post } from '@/types';

export const MARKET_RATES: MarketRate[] = [
  {
    id: 'mr-1',
    item: 'Shankar-6 Raw Cotton',
    specification: '29mm staple, Gujarat spot',
    rate: 56400,
    unit: 'per candy (356 kg)',
    change: '+300',
    updatedAt: '2026-12-10',
  },
  {
    id: 'mr-2',
    item: '30s Combed Hosiery Yarn',
    specification: 'Tirupur mill ex-rate',
    rate: 274,
    unit: 'per kg',
    change: '+2',
    updatedAt: '2026-12-10',
  },
  {
    id: 'mr-3',
    item: '40s Combed Warp Yarn',
    specification: 'Coimbatore cone',
    rate: 308,
    unit: 'per kg',
    change: '0',
    updatedAt: '2026-12-10',
  },
  {
    id: 'mr-4',
    item: '60x60 Cotton Cambric Greige',
    specification: '44" width, Bhiwandi powerloom',
    rate: 64,
    unit: 'per meter',
    change: '+1.5',
    updatedAt: '2026-12-10',
  },
  {
    id: 'mr-5',
    item: '40s Poplin Shirting Greige',
    specification: '58" wider width',
    rate: 96,
    unit: 'per meter',
    change: '-1',
    updatedAt: '2026-12-10',
  },
  {
    id: 'mr-6',
    item: '180 GSM Single Jersey RFD',
    specification: 'Bio-washed tubular knit',
    rate: 365,
    unit: 'per kg',
    change: '+4',
    updatedAt: '2026-12-10',
  },
];

export const JOURNAL_POSTS: Post[] = [
  {
    id: 'post-01',
    slug: 'cotton-yarn-rate-watch-december-2026',
    title: 'Cotton and Yarn Market Watch: Mid-Quarter Costing Notes',
    excerpt:
      '30s combed hosiery yarn edged up ₹2/kg in Tirupur this week while wider-width shirting greige held steady.',
    category: 'Market Watch',
    author: 'Raghavendra Nair',
    publishedAt: '2026-12-10',
    readTimeMinutes: 4,
    illustration: 'tshirt',
    image: null,
    featured: true,
    body: [
      {
        type: 'paragraph',
        text: 'Spinning mills across Tamil Nadu and Gujarat held firm on combed counts this week as export knitting orders picked up ahead of spring sampling. Shankar-6 raw cotton traded around ₹56,400 per candy, keeping 30s combed hosiery yarn near ₹274/kg ex-mill.',
      },
      {
        type: 'heading',
        text: 'What this means for garment costing',
      },
      {
        type: 'paragraph',
        text: 'For a standard 180 GSM crew-neck T-shirt consuming 0.28 kg of finished knitted fabric, a ₹4/kg swing in dyed RFD jersey alters garment fabric cost by roughly ₹1.15 per piece before cutting wastage. Larger shifts are coming from reactive dyeing charges rather than grey yarn.',
      },
      {
        type: 'list',
        items: [
          'Lock yarn rates for 45-day production windows on repeat essentials.',
          'Add 6% to 8% wastage buffer on tubular single jersey when cutting mixed size ratios.',
          'Confirm shrinkage percentage on sample yardage before cutting bulk rolls.',
        ],
      },
      {
        type: 'quote',
        text: 'A one-percent improvement in marker efficiency saves more margin on a 2,000-piece run than negotiating ₹2 off yarn.',
        attribution: 'Sourcing desk note, Tirupur',
      },
    ],
  },
  {
    id: 'post-02',
    slug: 'why-accurate-patterns-cut-fabric-waste',
    title: 'Why Accurate Master Patterns Cut Production Wastage',
    excerpt:
      'Small drafting errors at the armhole or side seam multiply across a 500-piece lay and inflate alteration rework.',
    category: 'Pattern Room',
    author: 'Meenakshi Deshmukh',
    publishedAt: '2026-12-06',
    readTimeMinutes: 5,
    illustration: 'shirt',
    image: null,
    body: [
      {
        type: 'paragraph',
        text: 'When a sample shirt fits well on the mannequin, teams often rush straight to grading without verifying seam-line lengths and notch alignment. On the cutting table, mismatched notches force operators to ease fabric unevenly, causing puckered armholes and twisted side seams.',
      },
      {
        type: 'heading',
        text: 'Three checks before releasing a marker',
      },
      {
        type: 'list',
        items: [
          'Walk every curved seam (sleeve cap to armhole, collar stand to neck drop) after grading all sizes.',
          'Standardise seam allowances across the entire tech pack so folder attachments stay calibrated.',
          'Include explicit grainline arrows and shrink allowance notes on every pattern piece.',
        ],
      },
      {
        type: 'paragraph',
        text: 'Correcting a pattern block during the first proto saves hours of line balancing later and keeps end-bit wastage under 4% on narrow-width fabrics.',
      },
    ],
  },
  {
    id: 'post-03',
    slug: 'marker-efficiency-44-vs-58-inch-width',
    title: '44-Inch vs 58-Inch Fabric Width: Planning Your Lay',
    excerpt:
      'Comparing consumption per shirt and end-bit loss across powerloom and auto-loom shirting widths.',
    category: 'Production',
    author: 'Farhan Siddiqui',
    publishedAt: '2026-12-02',
    readTimeMinutes: 4,
    illustration: 'shirt',
    image: null,
    body: [
      {
        type: 'paragraph',
        text: 'Domestic weavers frequently offer 44-inch (112 cm) cambric and poplin alongside 58-inch (148 cm) wider-width mill fabric. While the per-meter price of 44-inch cloth looks lower, piece placement inside the marker often tilts the true cost per garment.',
      },
      {
        type: 'heading',
        text: 'Comparing a regular-fit full-sleeve shirt',
      },
      {
        type: 'paragraph',
        text: 'On a 44-inch width, large and extra-large shirt panels leave awkward selvedge strips too narrow for yokes or cuffs, pushing consumption to 2.25–2.40 meters per piece. On a 58-inch width with a 4-size nested marker, average consumption drops toward 1.65–1.75 meters.',
      },
      {
        type: 'paragraph',
        text: 'Always run a miniature or CAD marker test using your exact size ratio (for example S:M:L:XL = 1:2:2:1) before buying greige yardage.',
      },
    ],
  },
  {
    id: 'post-04',
    slug: 'gsm-tolerance-and-shrinkage-testing',
    title: 'Testing GSM Tolerance and Wash Shrinkage Before Bulk Cutting',
    excerpt:
      'A practical floor checklist for testing fabric rolls as soon as they reach your godown.',
    category: 'Production',
    author: 'Ananya Kulkarni',
    publishedAt: '2026-11-27',
    readTimeMinutes: 4,
    illustration: 'activewear',
    image: null,
    body: [
      {
        type: 'paragraph',
        text: 'Incoming fabric rolls routinely vary by +/- 5% in GSM and up to 4% in length or width shrinkage. Cutting bulk garments before a simple wash-and-dry test is one of the fastest ways to miss buyer size tolerances.',
      },
      {
        type: 'list',
        items: [
          'Cut three 50 cm x 50 cm squares across the left, centre and right of a roll.',
          'Mark a 35 cm x 35 cm reference box along warp and weft directions.',
          'Wash and dry using the garment care label instructions, then re-measure.',
        ],
      },
      {
        type: 'paragraph',
        text: 'Feed the observed warp and weft shrinkage directly into your pattern block before printing the bulk marker.',
      },
    ],
  },
  {
    id: 'post-05',
    slug: 'tech-pack-checklist-for-small-brands',
    title: 'What Every Sample Room Needs in a Tech Pack',
    excerpt:
      'Clear BOM tables, stitch-per-inch callouts and POM diagrams prevent costly back-and-forth with factories.',
    category: 'Pattern Room',
    author: 'Meenakshi Deshmukh',
    publishedAt: '2026-11-21',
    readTimeMinutes: 5,
    illustration: 'kurta',
    image: null,
    body: [
      {
        type: 'paragraph',
        text: 'Independent labels often send inspiration photos without construction details. Sample masters then guess stitch density, interlining weight and pocket placement, leading to three or four unnecessary proto rounds.',
      },
      {
        type: 'heading',
        text: 'Minimum viable tech pack pages',
      },
      {
        type: 'list',
        items: [
          'Flat front and back technical sketch with callout arrows.',
          'Bill of materials listing fabric, GSM, thread ticket, buttons, fusing and labels.',
          'Graded measurement sheet with clear point-of-measurement diagrams.',
          'Packing and folding instruction sheet.',
        ],
      },
    ],
  },
  {
    id: 'post-06',
    slug: 'sourcing-cotton-cambric-and-poplin-india',
    title: 'Sourcing Notes: 60x60 Cambric vs 40s Poplin for Summer Lines',
    excerpt:
      'Understanding yarn count, reed-pick density and finishing differences across Indian weaving clusters.',
    category: 'Sourcing',
    author: 'Raghavendra Nair',
    publishedAt: '2026-11-15',
    readTimeMinutes: 4,
    illustration: 'kurta',
    image: null,
    body: [
      {
        type: 'paragraph',
        text: 'Both 60x60 cambric and 40s poplin are staples of summer apparel, yet they behave differently on the sewing floor. Cambric uses finer 60s warp and weft yarns for a lighter, softer drape suited to women’s kurtas and tops. Poplin carries heavier warp density, yielding crispness for structured shirts.',
      },
      {
        type: 'paragraph',
        text: 'When comparing mill quotes, always verify reed and pick counts (such as 92x88 for cambric or 132x72 for poplin) alongside whether the base cloth is carded or combed.',
      },
    ],
  },
];
