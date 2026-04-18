const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API ${path} failed: ${error}`);
  }
  return res.json();
}

export type VendorStorefront = {
  id: string;
  slug: string;
  name: string;
  photoUrl: string | null;
  quartier: string | null;
  arrondissement: string | null;
  phone: string;
  isLive: boolean;
  category: { nameFr: string; slug: string } | null;
};

export type ProductPublic = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  images: string[];
  stockStatus: 'available' | 'out_of_stock';
};

export const apiClient = {
  getVendorBySlug: (slug: string) =>
    apiFetch<VendorStorefront>(`/vendors/by-slug/${slug}`),

  getVendorProducts: (vendorSlug: string) =>
    apiFetch<ProductPublic[]>(`/products?vendorSlug=${vendorSlug}`),

  getWhatsappQr: (token: string) =>
    apiFetch<{ qr: string | null }>('/whatsapp/qr', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  getWhatsappStatus: (token: string) =>
    apiFetch<{ state: 'open' | 'connecting' | 'close' }>('/whatsapp/status', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  connectWhatsapp: (token: string) =>
    apiFetch<{ message: string }>('/whatsapp/connect', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),
};
