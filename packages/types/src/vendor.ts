export type VendorStatus = 'pending' | 'live' | 'suspended';

export interface Vendor {
  id: string;
  slug: string;
  name: string;
  phone: string;
  whatsappSessionId: string | null;
  photoUrl: string | null;
  categoryId: string | null;
  quartier: string | null;
  arrondissement: string | null;
  isLive: boolean;
  clerkUserId: string;
  createdAt: Date;
}

export interface CreateVendorDto {
  name: string;
  phone: string;
  clerkUserId: string;
}

export interface UpdateVendorDto {
  name?: string;
  photoUrl?: string;
  categoryId?: string;
  quartier?: string;
  arrondissement?: string;
}
