import { PaymentProviderType } from "./payment";

export interface PaymentProvider {
  id: string;
  providerName: string;
  provider: PaymentProviderType;
  logoUrl: string;
}

export const paymentProviders: readonly PaymentProvider[] = [
  {
    id: "6ebafc56-6d4d-4265-a8d4-c0e1e7806c19",
    providerName: "Azampesa",
    provider: PaymentProviderType.AZAM_PESA,
    logoUrl: `${import.meta.env.BASE_URL}images/payment-providers/azampesa.png`,
  },
  {
    id: "bbb6121c-b158-4078-aa09-67a584100746",
    providerName: "HaloPesa",
    provider: PaymentProviderType.HALO_PESA,
    logoUrl: `${import.meta.env.BASE_URL}images/payment-providers/halopesa.svg`,
  },
  {
    id: "bf61faec-1421-4e93-bc5b-41090fde3aa9",
    providerName: "Tigopesa",
    provider: PaymentProviderType.TIGO_PESA,
    logoUrl: `${import.meta.env.BASE_URL}images/payment-providers/tigopesa.svg`,
  },
  {
    id: "e21d2941-804f-42e6-a547-66bbbfc7d533",
    providerName: "Airtel",
    provider: PaymentProviderType.AIRTEL_MONEY,
    logoUrl: `${import.meta.env.BASE_URL}images/payment-providers/airtel.svg`,
  },
];
