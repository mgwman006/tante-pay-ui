import axios from "axios";
import {
  ApiResponse,
  PaymentIntentDetailsDTO,
  PaymentPartnerDTO,
  PaymentTransactionDetailsDTO,
  VirtualAccountDetailsDTO,
  VirtualAccountTopUpDTO,
} from "../models/payment";

const apiUrl = import.meta.env.VITE_TANTE_PAY_API_URL || "http://localhost:8085";

export const apiClient = axios.create({
  baseURL: `${apiUrl}/v1`,
  headers: {
    "Content-Type": "application/json",
  },
});

function handleResponse<T>(response: ApiResponse<T>): T {
  if (!response.success) {
    throw new Error(response.message ?? "Payment request failed");
  }
  return response.data;
}

export const paymentApi = {
  getIntent: async (serviceReferenceNumber: string) => {
    const res = await apiClient.get<ApiResponse<PaymentIntentDetailsDTO>>(
      `/payments/intents/${encodeURIComponent(serviceReferenceNumber)}`,
    );
    return handleResponse(res.data);
  },

  getPaymentPartners: async () => {
    const res = await apiClient.get<ApiResponse<PaymentPartnerDTO[]>>(
      "/api/v1/payment/transactions/partners",
      { baseURL: apiUrl },
    );
    const partners = handleResponse(res.data);
    if (!Array.isArray(partners)) {
      throw new TypeError("Invalid payment partners response");
    }
    return partners;
  },

  getVirtualAccount: async (userAccountId: number) => {
    const res = await apiClient.get<ApiResponse<VirtualAccountDetailsDTO>>(
      `/virtual-accounts/user/${userAccountId}`,
    );
    return handleResponse(res.data);
  },

  createVirtualAccount: async (userAccountId: number) => {
    const res = await apiClient.post<ApiResponse<VirtualAccountDetailsDTO>>(
      `/virtual-accounts/user/${userAccountId}`,
    );
    return handleResponse(res.data);
  },

  topUpVirtualAccount: async (userAccountId: number, request: VirtualAccountTopUpDTO) => {
    const res = await apiClient.post<ApiResponse<VirtualAccountDetailsDTO>>(
      `/virtual-accounts/${userAccountId}/top-up`,
      request,
    );
    return handleResponse(res.data);
  },

  payWithVirtualAccount: async (serviceReferenceNumber: string) => {
    const res = await apiClient.post<ApiResponse<PaymentTransactionDetailsDTO>>(
      `/api/v1/payment/transactions/virtual-account/pay/${encodeURIComponent(serviceReferenceNumber)}`,
      undefined,
      { baseURL: apiUrl },
    );
    return handleResponse(res.data);
  },
};
