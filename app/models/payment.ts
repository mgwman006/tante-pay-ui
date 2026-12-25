export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  statusCode: number;
}

export enum PaymentIntentStatus {
  PENDING = "PENDING",
  SENT = "SENT",
  PAID = "PAID",
  REFUNDED = "REFUNDED",
  EXPIRED = "EXPIRED",
}

export interface PaymentIntentDetailsDTO {
  id: number;
  service: string;
  serviceReferenceNumber: string;
  amount: number;
  currency: string;
  callbackUrl: string;
  paymentLink: string;
  status: PaymentIntentStatus;
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  refundedAt: string | null;
}

export enum PaymentProviderType {
  VIRTUAL_ACCOUNT = "VIRTUAL_ACCOUNT",
  M_PESA = "M_PESA",
  TIGO_PESA = "TIGO_PESA",
  AIRTEL_MONEY = "AIRTEL_MONEY",
  CARD = "CARD",
  MANUAL = "MANUAL",
  AZAM_PESA = "AZAM_PESA",
  HALO_PESA = "HALO_PESA",
}

export enum PaymentTransactionStatus {
  PENDING = "PENDING",
  SUCCESSFUL = "SUCCESSFUL",
  FAILED = "FAILED",
  REFUNDED = "REFUNDED",
  PROCESSING = "PROCESSING",
  CANCELLED = "CANCELLED",
}

export interface PaymentTransactionDetailsDTO {
  id: number;
  paymentIntentId: number;
  amount: number;
  externalTransactionId: string | null;
  provider: PaymentProviderType;
  status: PaymentTransactionStatus;
  initiatedAt: string;
  processedAt: string | null;
  failureReason: string | null;
}

export interface VirtualAccountDetailsDTO {
  id: number;
  userAccountId: number;
  balance: number;
  currency: string;
  active: boolean;
  accountType: string;
}

export interface InitiatePaymentDTO {
  intentId: number;
  accountNumber: string;
  provider: PaymentProviderType;
}
