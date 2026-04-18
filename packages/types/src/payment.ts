export type PaymentProvider = 'mtn' | 'moov';
export type PaymentStatus = 'initiated' | 'success' | 'failed';

export interface Payment {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  providerRef: string | null;
  status: PaymentStatus;
  amount: number; // integer, FCFA
  webhookReceivedAt: Date | null;
  createdAt: Date;
}

export interface InitiatePaymentDto {
  orderId: string;
  provider: PaymentProvider;
  amount: number;
  clientPhone: string;
}
