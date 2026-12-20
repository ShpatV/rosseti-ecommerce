import { api } from './api';
import { toSearchParams, type CatalogFilters } from './filters';

export interface Facet {
  value: string;
  count: number;
}

export interface Facets {
  sizes: Facet[];
  colors: Facet[];
  priceCents: { min: number | null; max: number | null };
}

export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  imageUrl: string | null;
  hoverImageUrl: string | null;
  inStock: boolean;
  sizes: string[];
  colors: string[];
  category: { slug: string; name: string } | null;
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
  available: boolean;
  lowStock: boolean;
}

export interface ProductDetail {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  /** Fabric & care, plain text. */
  details: string | null;
  priceCents: number;
  category: { slug: string; name: string } | null;
  images: { url: string; alt: string }[];
  variants: Variant[];
}

export interface CategoryNode {
  slug: string;
  name: string;
  imageUrl: string | null;
  children: CategoryNode[];
}

/** Server-side fetches are cached for 60s (ISR), matching the API's CDN cache. */
const REVALIDATE = { next: { revalidate: 60 } } as RequestInit;

export function listProducts(filters: CatalogFilters, category?: string) {
  const params = toSearchParams(filters);
  if (category) params.set('category', category);
  return api<ProductList>(`/v1/products?${params}`, REVALIDATE);
}

export const getProduct = (slug: string) =>
  api<ProductDetail>(`/v1/products/${encodeURIComponent(slug)}`, REVALIDATE);

export const getCategories = () => api<CategoryNode[]>('/v1/categories', REVALIDATE);

/** For chrome (header, footer, homepage): an API hiccup must not break the page. */
export const getCategoriesSafe = () => getCategories().catch(() => [] as CategoryNode[]);

/** "You may also like"; an API hiccup leaves the row out rather than breaking the page. */
export const getRelated = (slug: string) =>
  api<ProductSummary[]>(`/v1/products/${encodeURIComponent(slug)}/related`, REVALIDATE).catch(
    () => [] as ProductSummary[],
  );
