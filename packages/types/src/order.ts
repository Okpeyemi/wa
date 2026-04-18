export type OrderStatus = 'pending' | 'confirmed' | 'paid' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  vendorId: string;
  clientId: string | null;
  clientName: string;
  clientPhone: string;
  status: OrderStatus;
  total: number; // integer, FCFA
  whatsappNotifiedAt: Date | null;
  createdAt: Date;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: number; // integer, FCFA
}

export interface CreateOrderDto {
  vendorId: string;
  clientId?: string;
  clientName: string;
  clientPhone: string;
  items: Array<{ productId: string; quantity: number }>;
}
