import { api } from './api';

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export interface StaffProfile {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}

export interface AdminVariant {
  id: string;
  sku: string;
  size: string;
  color: string;
  stockQty: number;
  priceCents: number | null;
}

export interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  priceCents: number;
  status: ProductStatus;
  category: { id: string; slug: string; name: string } | null;
  images: { id: string; url: string; alt: string; position: number }[];
  variants: AdminVariant[];
  totalStock: number;
  updatedAt: string;
}

export interface AdminBanner {
  id: string;
  placement: 'HERO' | 'PROMO' | 'ANNOUNCEMENT';
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  imageUrl: string | null;
  mobileImageUrl: string | null;
  alt: string | null;
  active: boolean;
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
}

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
  imageUrl: string | null;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

/** Browser-side calls to the admin API; the HttpOnly cookie rides along. */
export const adminApi = {
  login: (email: string, password: string) =>
    api<StaffProfile>('/v1/admin/auth/login', json('POST', { email, password })),
  logout: () => api<void>('/v1/admin/auth/logout', json('POST', {})),
  me: () => api<StaffProfile>('/v1/admin/auth/me', { cache: 'no-store' }),

  listProducts: (params: URLSearchParams) =>
    api<{ items: AdminProduct[]; total: number; page: number; totalPages: number }>(
      `/v1/admin/products?${params}`,
      { cache: 'no-store' },
    ),
  getProduct: (id: string) => api<AdminProduct>(`/v1/admin/products/${id}`, { cache: 'no-store' }),
  createProduct: (body: unknown) => api<AdminProduct>('/v1/admin/products', json('POST', body)),
  updateProduct: (id: string, body: unknown) =>
    api<AdminProduct>(`/v1/admin/products/${id}`, json('PATCH', body)),
  archiveProduct: (id: string) => api<void>(`/v1/admin/products/${id}`, { method: 'DELETE' }),
  addVariant: (productId: string, body: unknown) =>
    api<AdminVariant>(`/v1/admin/products/${productId}/variants`, json('POST', body)),
  adjustStock: (variantId: string, delta: number, reason: string) =>
    api<AdminVariant>(
      `/v1/admin/variants/${variantId}/stock-adjustments`,
      json('POST', { delta, reason }),
    ),

  listCategories: () => api<AdminCategory[]>('/v1/admin/categories', { cache: 'no-store' }),
  createCategory: (body: unknown) => api<AdminCategory>('/v1/admin/categories', json('POST', body)),
  updateCategory: (id: string, body: unknown) =>
    api<AdminCategory>(`/v1/admin/categories/${id}`, json('PATCH', body)),
  deleteCategory: (id: string) => api<void>(`/v1/admin/categories/${id}`, { method: 'DELETE' }),

  listBanners: () => api<AdminBanner[]>('/v1/admin/banners', { cache: 'no-store' }),
  createBanner: (body: unknown) => api<AdminBanner>('/v1/admin/banners', json('POST', body)),
  updateBanner: (id: string, body: unknown) =>
    api<AdminBanner>(`/v1/admin/banners/${id}`, json('PATCH', body)),
  deleteBanner: (id: string) => api<void>(`/v1/admin/banners/${id}`, { method: 'DELETE' }),
};
