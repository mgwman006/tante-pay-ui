export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  statusCode: number;
}

export enum PaymentIntentStatus {
  PENDING = "PENDING",
  PAID = "PAID",
  REFUNDED = "REFUNDED",
  EXPIRED = "EXPIRED",
}

export interface PaymentIntentDetailsDTO {
  id: number;
  userAccountId: number;
  service: string;
  serviceReferenceNumber: string;
  amount: number;
  currency: string;
  statusCallbackUrl: string;
  paymentLink: string;
  status: PaymentIntentStatus;
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  refundedAt: string | null;
}

export interface PaymentPartnerDTO {
  id: string;
  logoUrl: string;
  partnerName: string;
  provider: number;
  vendorName: string;
  paymentVendorId: string;
  paymentPartnerId: string;
  paymentAcknowledgmentRoute: string;
  currency: string;
  status: string;
  vendorType: string;
  partnerType: string;
}

export enum PaymentProvider {
  VIRTUAL_ACCOUNT = "VIRTUAL_ACCOUNT",
  MPESA = "MPESA",
  TIGOPESA = "TIGOPESA",
  AIRTEL_MONEY = "AIRTEL_MONEY",
  CARD = "CARD",
  MANUAL = "MANUAL",
  AZAM_PAY = "AZAM_PAY",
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
  provider: PaymentProvider;
  status: PaymentTransactionStatus;
  initiatedAt: string;
  processedAt: string | null;
  failureReason: string | null;
}

export interface VirtualAccountDetailsDTO {
  id: number;
  userId: number;
  balance: number;
  currency: string;
  active: boolean;
}

export interface VirtualAccountTopUpDTO {
  amount: number;
  type: "TOP_UP";
  reference: string;
  description: string;
}
