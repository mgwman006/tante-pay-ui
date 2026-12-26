import axios from "axios";
import { NotificationInstance } from "antd/es/notification/interface";
import { paymentApi } from "../api/api";
import {
  InitiatePaymentDTO,
  PaymentIntentDetailsDTO,
  PaymentTransactionDetailsDTO,
  VirtualAccountDetailsDTO,
} from "../models/payment";

const notifyError = (
  notificationApi: NotificationInstance,
  error: unknown,
  fallbackTitle: string,
) => {
  const message = axios.isAxiosError(error)
    ? (error.response?.data as { message?: string } | undefined)?.message ?? error.message
    : error instanceof Error
      ? error.message
      : "Unexpected payment error";

  notificationApi.error({
    message: fallbackTitle,
    description: message,
  });
};

export const getPaymentIntent = async (
  serviceReferenceNumber: string,
  notificationApi: NotificationInstance,
): Promise<PaymentIntentDetailsDTO | null> => {
  try {
    return await paymentApi.getIntent(serviceReferenceNumber);
  } catch (error) {
    notifyError(notificationApi, error, "Unable to load payment details");
    return null;
  }
};

export const initiateProviderPayment = async (
  request: InitiatePaymentDTO,
  notificationApi: NotificationInstance,
): Promise<PaymentTransactionDetailsDTO | null> => {
  try {
    return await paymentApi.initiatePayment(request);
  } catch (error) {
    notifyError(notificationApi, error, "Unable to initiate Airtel Money payment");
    return null;
  }
};

export const getAirtelPaymentTransaction = async (
  transactionId: number,
  notificationApi: NotificationInstance,
): Promise<PaymentTransactionDetailsDTO | null> => {
  try {
    return await paymentApi.getPaymentTransaction(transactionId);
  } catch (error) {
    notifyError(notificationApi, error, "Unable to check Airtel Money payment");
    return null;
  }
};

export const getPaymentTransactionsByIntent = async (
  paymentIntentId: number,
  notificationApi?: NotificationInstance,
): Promise<PaymentTransactionDetailsDTO[] | null> => {
  try {
    return await paymentApi.getPaymentTransactionsByIntent(paymentIntentId);
  } catch (error) {
    if (notificationApi) notifyError(notificationApi, error, "Unable to recover payment status");
    return null;
  }
};

export const getVirtualAccount = async (
  userAccountId: number,
  token: string,
  notificationApi: NotificationInstance,
): Promise<
  | { status: "available"; account: VirtualAccountDetailsDTO }
  | { status: "not_found" }
  | { status: "error" }
> => {
  try {
    const account = await paymentApi.getVirtualAccount(userAccountId, token);
    if (account.userAccountId !== userAccountId) throw new Error("Wallet does not match the signed-in account");
    return { status: "available", account };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return { status: "not_found" };
    }
    notifyError(notificationApi, error, "Unable to load Tante Wallet");
    return { status: "error" };
  }
};

export const createVirtualAccount = async (
  userAccountId: number,
  token: string,
  notificationApi: NotificationInstance,
): Promise<VirtualAccountDetailsDTO | null> => {
  try {
    const account = await paymentApi.createVirtualAccount(userAccountId, token);
    if (account.userAccountId !== userAccountId) throw new Error("Wallet does not match the signed-in account");
    return account;
  } catch (error) {
    notifyError(notificationApi, error, "Unable to set up Tante Wallet");
    return null;
  }
};

export const payWithVirtualAccount = async (
  serviceReferenceNumber: string,
  virtualAccountId: number,
  token: string,
  notificationApi: NotificationInstance,
): Promise<PaymentTransactionDetailsDTO | null> => {
  try {
    return await paymentApi.payWithVirtualAccount(serviceReferenceNumber, virtualAccountId, token);
  } catch (error) {
    notifyError(notificationApi, error, "Tante Wallet payment failed");
    return null;
  }
};
