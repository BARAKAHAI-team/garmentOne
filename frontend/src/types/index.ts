export type PatternCategorySlug = 'infants' | 'kids' | 'mens' | 'womens';

export type PatternFormat = string;

export type GarmentIllustrationType =
  | 'shirt'
  | 'kurta'
  | 'trousers'
  | 'tshirt'
  | 'kids'
  | 'activewear';

export interface PatternCategory {
  slug: PatternCategorySlug;
  name: string;
  description: string;
  illustration: GarmentIllustrationType;
}

export interface Pattern {
  id: string;
  slug: string;
  title: string;
  category: PatternCategorySlug;
  categoryLabel: string;
  shortDescription: string;
  description: string;
  formats: PatternFormat[];
  isFree: boolean;
  price: number; // 0 when free
  hasPrintOption: boolean;
  printPrice?: number;
  brownSheetPrice?: number;
  whiteSheetPrice?: number;
  includedItems: string[];
  sizesCovered: string;
  seamAllowanceNote: string;
  licenseTerms: string;
  illustration: GarmentIllustrationType;
  image: string | null;
  gallery: (string | null)[];
  featured?: boolean;
}

export type ProductCategorySlug = 'mens' | 'womens' | 'essentials' | 'workwear';

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  colorHex: string;
  stock: number;
  image?: string | null;
  gallery?: string[];
}

export interface SizeChartRow {
  size: string;
  chest: string;
  waist: string;
  length: string;
  shoulder?: string;
}

export interface SizeChart {
  unit: 'inches' | 'cm';
  note: string;
  rows: SizeChartRow[];
}

export interface ProductPrintFile {
  fileName: string;
  url: string;
  sizeBytes?: number;
  priceInr?: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategorySlug;
  categoryLabel: string;
  shortDescription: string;
  description: string;
  fabricDetails: string;
  fitDetails: string;
  careInstructions: string;
  price: number;
  illustration: GarmentIllustrationType;
  image: string | null;
  gallery: (string | null)[];
  variants: ProductVariant[];
  sizeChart: SizeChart;
  printFile?: ProductPrintFile | null;
  featured?: boolean;
}

export type PostCategory = 'Market Watch' | 'Pattern Room' | 'Production' | 'Sourcing';

export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: PostCategory;
  author: string;
  publishedAt: string;
  readTimeMinutes: number;
  illustration: GarmentIllustrationType;
  image: string | null;
  coverImage?: string;
  featured?: boolean;
  body: Array<
    | { type: 'heading'; text: string }
    | { type: 'paragraph'; text: string }
    | { type: 'list'; items: string[] }
    | { type: 'quote'; text: string; attribution?: string }
  >;
}

export interface MarketRate {
  id: string;
  item: string;
  specification: string;
  rate: number;
  unit: string;
  change: string;
  updatedAt: string;
}

export type OrderItemType = 'digital' | 'physical' | 'print_addon';

export interface OrderItem {
  id: string;
  itemId: string;
  slug: string;
  title: string;
  type: OrderItemType;
  price: number;
  quantity: number;
  variantLabel?: string;
  formats?: PatternFormat[];
}

export type OrderStatus = 'Placed' | 'Packed' | 'Shipped' | 'Delivered';

export interface Shipment {
  carrier: string;
  trackingNumber: string;
  trackingUrl?: string;
  estimatedDelivery?: string;
}

export interface Address {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pinCode: string;
  isDefault?: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  subtotal: number;
  shipping: number;
  total: number;
  paymentMethod: string;
  paymentId: string;
  items: OrderItem[];
  shippingAddress?: Address;
  shipment?: Shipment;
}

export interface Entitlement {
  id: string;
  patternId: string;
  patternSlug: string;
  category: PatternCategorySlug;
  title: string;
  formats: PatternFormat[];
  downloadsUsed: number;
  maxDownloads: number;
  acquiredAt: string;
  source: 'free' | 'purchased';
}

export type JobServiceType =
  | 'Pattern making'
  | 'Garment design'
  | 'Fabric consumption'
  | 'Pattern grading'
  | 'Other';

export type JobOrderStatus =
  | 'Submitted'
  | 'Under review'
  | 'Completed';

export interface JobAttachment {
  name: string;
  sizeBytes: number;
  mimeType: string;
  url?: string;
}

export interface JobOrder {
  id: string;
  jobNumber: string;
  createdAt: string;
  name: string;
  phone: string;
  email: string;
  service: JobServiceType;
  description: string;
  attachments: JobAttachment[];
  status: JobOrderStatus;
  notes?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  provider: 'phone' | 'google';
  role?: 'user' | 'seller' | 'admin';
  avatarUrl?: string | null;
}

export interface PatternFileRecord {
  id: string;
  patternId: string;
  format: PatternFormat;
  fileName: string;
  storageBucket: string;
  storagePath: string;
  sizeBytes: number;
}

export interface BagItem {
  id: string;
  itemId: string;
  slug: string;
  category?: PatternCategorySlug;
  title: string;
  type: OrderItemType;
  price: number;
  quantity: number;
  variantId?: string;
  variantLabel?: string;
  formats?: PatternFormat[];
  illustration: GarmentIllustrationType;
  image?: string | null;
}

export interface WishlistItem {
  id: string;
  kind: 'pattern' | 'product';
  slug: string;
  category: string;
  title: string;
  subtitle: string;
  price: number;
  isFree?: boolean;
  illustration: GarmentIllustrationType;
  image?: string | null;
}

export interface PatternFilters {
  category?: PatternCategorySlug | 'all';
  type?: 'all' | 'free' | 'paid';
  format?: PatternFormat | 'all';
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'title-asc';
}

export interface ProductFilters {
  category?: ProductCategorySlug | 'all';
  size?: string;
  color?: string;
  priceRange?: 'all' | 'under-800' | '800-1200' | 'over-1200';
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'name-asc';
}
