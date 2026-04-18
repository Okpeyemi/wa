export type ProductSource = 'wa_catalog' | 'manual';
export type StockStatus = 'available' | 'out_of_stock';

export interface Product {
  id: string;
  vendorId: string;
  name: string;
  description: string | null;
  price: number; // integer, FCFA
  images: string[];
  stockStatus: StockStatus;
  source: ProductSource;
  meilisearchId: string | null;
  createdAt: Date;
}

export interface CreateProductDto {
  vendorId: string;
  name: string;
  description?: string;
  price: number;
  images?: string[];
  source: ProductSource;
}
