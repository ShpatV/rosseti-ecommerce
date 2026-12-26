import type { Locale } from '@/i18n/config';
import { api } from './api';
import { localizeCard, localizeProduct, localizeTree } from './localized';
import { toSearchParams, type CatalogFilters } from './filters';

export interface Facet {
  value: string;
  count: number;
}

export interface Facets {
  sizes: Facet[];
  colors: Facet[];
  priceCents: { min: number | null; max: number | null };
  /** Products on sale here with the other filters; null = no Sale filter. */
  sale?: number | null;
}

export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  nameSq?: string | null;
  /** What the shopper pays now; the regular price is `wasPriceCents` during a sale. */
  priceCents: number;
  wasPriceCents?: number | null;
  isNew?: boolean;
  imageUrl: string | null;
  hoverImageUrl: string | null;
  inStock: boolean;
  sizes: string[];
  colors: string[];
  category: CategoryRef | null;
}

export interface ProductList {
  items: ProductSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  facets: Facets;
}

export interface Variant {
  id: string;
  sku: string;
  size: string;
  color: string;
  priceCents: number;
  wasPriceCents?: number | null;
  available: boolean;
  lowStock: boolean;
}

export type Fit = 'SLIM' | 'REGULAR' | 'RELAXED' | 'TAILORED';

export interface Rating {
  average: number;
  count: number;
}

export interface ProductPhoto {
  url: string;
  alt: string;
  /** Colour the photo shows; null = any. */
  color?: string | null;
}

export interface Review {
  id: string;
  authorName: string;
  rating: number;
  body: string | null;
  createdAt: string;
}

export interface ProductDetail {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  /** Fabric & care, plain text. */
  details: string | null;
  nameSq?: string | null;
  descriptionSq?: string | null;
  detailsSq?: string | null;
  priceCents: number;
  wasPriceCents?: number | null;
  /** End of the running sale, if it has one. */
  saleEndsAt?: string | null;
  isNew?: boolean;
  fit?: Fit | null;
  modelHeightCm?: number | null;
  modelSize?: string | null;
  /** From approved reviews; null without any. */
  rating?: Rating | null;
  /** "Complete the look", picked by the team. */
  look?: ProductSummary[];
  category: CategoryRef | null;
  images: ProductPhoto[];
  variants: Variant[];
}

/** `name` is already in the page's locale once fetched with one. */
export interface CategoryRef {
  slug: string;
  name: string;
  nameSq?: string | null;
}

export interface CategoryNode {
  slug: string;
  name: string;
  nameSq?: string | null;
  imageUrl: string | null;
  /** Live products, sub-categories included. */
  productCount?: number;
  children: CategoryNode[];
}

/** Server-side fetches are cached for 60s (ISR), matching the API's CDN cache. */
const REVALIDATE = { next: { revalidate: 60 } } as RequestInit;

const localizeCards = (items: ProductSummary[], locale: Locale) =>
  items.map((p) => localizeCard(p, locale));

export async function listProducts(filters: CatalogFilters, locale: Locale, category?: string) {
  const params = toSearchParams(filters);
  if (category) params.set('category', category);
  const list = await api<ProductList>(`/v1/products?${params}`, REVALIDATE);
  return { ...list, items: localizeCards(list.items, locale) };
}

export async function getProduct(slug: string, locale: Locale) {
  const p = await api<ProductDetail>(`/v1/products/${encodeURIComponent(slug)}`, REVALIDATE);
  return { ...localizeProduct(p, locale), look: localizeCards(p.look ?? [], locale) };
}

/** An API hiccup leaves the reviews out rather than breaking the page. */
export const getReviews = (slug: string) =>
  api<{ rating: Rating | null; items: Review[] }>(
    `/v1/products/${encodeURIComponent(slug)}/reviews`,
    REVALIDATE,
  ).catch(() => null);

/** Whether anything is on sale now; decides if the shop shows its Sale link. */
export const hasSale = () =>
  api<{ count: number }>('/v1/sale', REVALIDATE)
    .then((s) => s.count > 0)
    .catch(() => false);

export const getCategories = async (locale: Locale) =>
  localizeTree(await api<CategoryNode[]>('/v1/categories', REVALIDATE), locale);

/** For chrome (header, footer, homepage): an API hiccup must not break the page. */
export const getCategoriesSafe = (locale: Locale) =>
  getCategories(locale).catch(() => [] as CategoryNode[]);

/** "You may also like"; an API hiccup leaves the row out rather than breaking the page. */
export const getRelated = (slug: string, locale: Locale) =>
  api<ProductSummary[]>(`/v1/products/${encodeURIComponent(slug)}/related`, REVALIDATE)
    .then((items) => localizeCards(items, locale))
    .catch(() => [] as ProductSummary[]);
