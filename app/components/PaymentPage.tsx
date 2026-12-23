import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Flex,
  Input,
  InputNumber,
  Modal,
  Result,
  Space,
  Spin,
  Tag,
  Typography,
  notification,
} from "antd";
import { ReloadOutlined, WalletOutlined } from "@ant-design/icons";
import {
  PaymentIntentDetailsDTO,
  PaymentIntentStatus,
  PaymentProviderType,
  PaymentTransactionStatus,
  VirtualAccountDetailsDTO,
  VirtualAccountTopUpDTO,
} from "../models/payment";
import { paymentProviders } from "../models/paymentProviders";
import {
  createVirtualAccount,
  getAirtelPaymentTransaction,
  getPaymentIntent,
  getPaymentTransactionsByIntent,
  getVirtualAccount,
  initiateProviderPayment,
  payWithVirtualAccount,
  topUpVirtualAccount,
} from "../services/paymentService";

const { Title, Text } = Typography;

const formatAmount = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);

// The backend stores its LocalDateTime values in UTC without an offset.
const parseUtcDate = (value: string) =>
  new Date(/[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`);

const formatDateTime = (value: string) => {
  const date = parseUtcDate(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-TZ", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
};

const formatLabel = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

function isPaid(intent: PaymentIntentDetailsDTO) {
  // The current backend records paidAt when settling but can leave status PENDING.
  return intent.status === PaymentIntentStatus.PAID || Boolean(intent.paidAt);
}

export default function PaymentPage() {
  const { serviceReferenceNumber, reference: legacyReference } = useParams();
  const [searchParams] = useSearchParams();
  const reference = serviceReferenceNumber ?? legacyReference ?? searchParams.get("reference") ?? undefined;
  const currentReference = useRef(reference);
  currentReference.current = reference;
  const returnUrl = searchParams.get("returnUrl");
  const [notificationApi, contextHolder] = notification.useNotification();
  const [intent, setIntent] = useState<PaymentIntentDetailsDTO | null>(null);
  const [virtualAccount, setVirtualAccount] = useState<VirtualAccountDetailsDTO | null>(null);
  const [accountNotFound, setAccountNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [toppingUp, setToppingUp] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState<number | null>(null);
  const [pendingTopUp, setPendingTopUp] = useState<VirtualAccountTopUpDTO | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [airtelPhone, setAirtelPhone] = useState("");
  const [airtelSubmitting, setAirtelSubmitting] = useState(false);
  const [airtelTransactionId, setAirtelTransactionId] = useState<number | null>(null);
  const [airtelPollCount, setAirtelPollCount] = useState(0);
  const [selectedProvider, setSelectedProvider] = useState<PaymentProviderType | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const refresh = useCallback(() => setReloadCount((count) => count + 1), []);

  useEffect(() => {
    let cancelled = false;
    setIntent(null);
    setVirtualAccount(null);
    setAccountNotFound(false);
    setLoading(true);

    const load = async () => {
      if (!reference) {
        setLoading(false);
        return;
      }

      const loadedIntent = await getPaymentIntent(reference, notificationApi);
      if (cancelled) return;
      setIntent(loadedIntent);
      if (loadedIntent && loadedIntent.status === PaymentIntentStatus.PENDING && !isPaid(loadedIntent)) {
        const transactions = await getPaymentTransactionsByIntent(loadedIntent.id, notificationApi);
        const unresolved = transactions.find((transaction) =>
          transaction.status === PaymentTransactionStatus.PENDING ||
          transaction.status === PaymentTransactionStatus.PROCESSING,
        );
        if (unresolved) {
          setAirtelTransactionId(unresolved.id);
          setAirtelPollCount(0);
        }

        const result = await getVirtualAccount(loadedIntent.userAccountId, notificationApi);
        if (cancelled) return;
        if (result.status === "available") setVirtualAccount(result.account);
        setAccountNotFound(result.status === "not_found");
      }
      if (loadedIntent) setNeedsRefresh(false);
      setLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [reference, notificationApi, reloadCount]);

  useEffect(() => {
    setAirtelPhone("");
    setAirtelSubmitting(false);
    setAirtelTransactionId(null);
    setAirtelPollCount(0);
    setSelectedProvider(null);
  }, [reference]);

  useEffect(() => {
    setTopUpAmount(null);
    setPendingTopUp(null);
    setTopUpOpen(false);
  }, [reference]);

  useEffect(() => {
    if (!airtelTransactionId) return;

    let cancelled = false;
    const poll = async () => {
      if (airtelPollCount >= 30) {
        notificationApi.warning({
          message: "Airtel Money payment is still pending",
          description: "Check the payment status again later. Do not retry until the status is confirmed.",
        });
        return;
      }

      const transaction = await getAirtelPaymentTransaction(airtelTransactionId, notificationApi);
      if (cancelled) return;

      if (transaction?.status === PaymentTransactionStatus.SUCCESSFUL) {
        setAirtelTransactionId(null);
        setAirtelPollCount(0);
        notificationApi.success({
          message: "Payment completed",
          description: `Airtel Money transaction ${transaction.externalTransactionId ?? transaction.id} was successful.`,
        });
        refresh();
      } else if (transaction?.status === PaymentTransactionStatus.FAILED) {
        setAirtelTransactionId(null);
        setAirtelPollCount(0);
        notificationApi.error({
          message: "Airtel Money payment failed",
          description: transaction.failureReason ?? "The payment could not be completed.",
        });
      } else if (transaction?.status === PaymentTransactionStatus.PENDING ||
        transaction?.status === PaymentTransactionStatus.PROCESSING) {
        setAirtelPollCount((count) => count + 1);
      }
    };

    const timer = window.setTimeout(() => void poll(), airtelPollCount === 0 ? 500 : 4000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [airtelTransactionId, airtelPollCount, notificationApi, refresh]);

  const handleCreateAccount = async () => {
    if (!intent || !reference || creatingAccount) return;
    const requestedReference = reference;
    setCreatingAccount(true);
    const account = await createVirtualAccount(intent.userAccountId, notificationApi);
    if (requestedReference === currentReference.current && account) {
      setVirtualAccount(account);
      setAccountNotFound(false);
    }
    setCreatingAccount(false);
  };

  const handleAirtelPay = async (provider: PaymentProviderType) => {
    if (!intent || !reference || airtelSubmitting || airtelTransactionId) return;

    const normalizedPhone = airtelPhone.trim().replace(/\s|-|_/g, "");
    if (!/^255\d{9}$/.test(normalizedPhone) && !/^0\d{9}$/.test(normalizedPhone)) {
      notificationApi.warning({
        message: "Enter a valid Airtel Money number",
        description: "Use a Tanzanian number such as 255700123456 or 0700123456.",
      });
      return;
    }

    const accountNumber = normalizedPhone.startsWith("0")
      ? `255${normalizedPhone.slice(1)}`
      : normalizedPhone;

    setAirtelSubmitting(true);
    setSelectedProvider(provider);
    const transaction = await initiateProviderPayment({
      intentId: intent.id,
      accountNumber,
      provider,
    }, notificationApi);
    setAirtelSubmitting(false);

    if (transaction) {
      setAirtelTransactionId(transaction.id);
      setAirtelPollCount(0);
      notificationApi.info({
        message: "Airtel Money request sent",
        description: "Approve the payment prompt on your phone. Do not submit again while it is pending.",
      });
    }
  };
  const handlePay = async () => {
    if (!reference || !intent || submitting || needsRefresh) return;
    if (parseUtcDate(intent.expiresAt).getTime() <= Date.now()) {
      notificationApi.warning({
        message: "Payment expired",
        description: "Please request a new payment from the service.",
      });
      refresh();
      return;
    }
    setSubmitting(true);
    const transaction = await payWithVirtualAccount(reference, notificationApi);
    if (transaction?.status === PaymentTransactionStatus.SUCCESSFUL) {
      notificationApi.success({
        message: "Payment completed",
        description: `Transaction ${transaction.externalTransactionId ?? transaction.id} was successful.`,
      });
      setNeedsRefresh(false);
      refresh();
    } else if (transaction) {
      setNeedsRefresh(true);
      const failed = transaction.status === PaymentTransactionStatus.FAILED;
      notificationApi[failed ? "error" : "warning"]({
        message: failed ? "Payment failed" : "Payment status not confirmed",
        description: transaction.failureReason ??
          (failed ? "The wallet payment could not be completed." : "Refresh the payment status before attempting another payment."),
      });
    } else {
      setNeedsRefresh(true);
    }
    setSubmitting(false);
  };

  const handleTopUp = async () => {
    if (!intent || !virtualAccount || !reference || toppingUp) return;
    if (parseUtcDate(intent.expiresAt).getTime() <= Date.now()) {
      notificationApi.warning({
        message: "Payment expired",
        description: "Please request a new payment from the service.",
      });
      refresh();
      return;
    }
    let request = pendingTopUp;
    if (!request) {
      if (topUpAmount === null || !Number.isFinite(topUpAmount) || topUpAmount < 0.01 || topUpAmount > 9999999999.99) {
        notificationApi.warning({ message: "Enter a valid top-up amount" });
        return;
      }
      request = {
        amount: topUpAmount,
        type: "TOP_UP",
        reference: `simulated-top-up-${crypto.randomUUID()}`,
        description: "Development-only simulated top-up; no funds collected",
      };
    }
    const requestedReference = reference;
    setPendingTopUp(request);
    setToppingUp(true);
    const account = await topUpVirtualAccount(intent.userAccountId, request, notificationApi);
    if (requestedReference === currentReference.current && account) {
      setVirtualAccount(account);
      setPendingTopUp(null);
      setTopUpAmount(null);
      setTopUpOpen(false);
      notificationApi.success({
        message: "Simulated top-up completed",
        description: "Your Tante Wallet was credited. No real money was collected.",
      });
    }
    setToppingUp(false);
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f8fafc" }}>
        {contextHolder}
        <Spin size="large" tip="Loading payment details..." />
      </div>
    );
  }

  if (!reference || !intent) {
    return (
      <div style={{ minHeight: "100vh", padding: "48px 16px", background: "#f8fafc" }}>
        {contextHolder}
        <Card style={{ maxWidth: 640, margin: "0 auto", borderRadius: 12 }}>
          <Result
            status="warning"
            title={reference ? "Unable to load payment" : "Payment reference missing"}
            subTitle={reference ? "Check the payment link or try again." : "Open the checkout link provided by the service."}
            extra={reference ? <Button onClick={refresh}>Try again</Button> : undefined}
          />
        </Card>
      </div>
    );
  }

  const paid = isPaid(intent);
  const expired = intent.status === PaymentIntentStatus.EXPIRED ||
    (intent.status === PaymentIntentStatus.PENDING && !paid && parseUtcDate(intent.expiresAt).getTime() <= Date.now());
  const refunded = intent.status === PaymentIntentStatus.REFUNDED;
  const payable = intent.status === PaymentIntentStatus.PENDING && !paid && !expired;
  const sameCurrency = virtualAccount?.currency === intent.currency;
  const canPay = payable && virtualAccount?.active && sameCurrency &&
    virtualAccount.balance >= intent.amount && !needsRefresh;
  const displayStatus = refunded ? "Refunded" : paid ? "Paid" : expired ? "Expired" : formatLabel(intent.status);

  return (
    <div style={{ minHeight: "100vh", padding: "32px 16px", background: "#f8fafc" }}>
      {contextHolder}
      <div style={{ maxWidth: 680, margin: "0 auto" }}>
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card style={{ borderRadius: 12, borderColor: "#e2e8f0" }}>
            <Flex justify="space-between" align="center" wrap gap={12}>
              <div>
                <Title level={4} style={{ margin: 0 }}>Tante Pay</Title>
                <Text type="secondary">Service reference: {intent.serviceReferenceNumber}</Text>
              </div>
              <Tag color={refunded ? "default" : paid ? "green" : expired ? "default" : "gold"}>
                {displayStatus}
              </Tag>
            </Flex>
            <Descriptions column={{ xs: 1, sm: 2 }} style={{ marginTop: 20 }} size="small">
              <Descriptions.Item label="Amount">
                <Text strong>{formatAmount(intent.amount, intent.currency)}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Service">{formatLabel(intent.service)}</Descriptions.Item>
              <Descriptions.Item label="Expires at">{formatDateTime(intent.expiresAt)}</Descriptions.Item>
            </Descriptions>
          </Card>

          {!payable ? (
            <Card style={{ borderRadius: 12, borderColor: "#e2e8f0" }}>
              <Result
                status={refunded ? "info" : paid ? "success" : "warning"}
                title={refunded ? "Payment refunded" : paid ? "Payment completed" : expired ? "Payment expired" : "Payment unavailable"}
                subTitle={refunded ? "This payment has been refunded." : paid
                  ? `Paid ${formatAmount(intent.amount, intent.currency)}.`
                  : expired ? "This payment link has expired. Please request a new payment from the service."
                    : `The payment cannot be settled while its status is ${displayStatus}.`}
                extra={returnUrl ? <Button type="primary" href={returnUrl}>Return to application</Button> : undefined}
              />
            </Card>
          ) : (
            <Card title="Choose how to pay" style={{ borderRadius: 12, borderColor: "#e2e8f0" }}>
              <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                <Card size="small" style={{ borderRadius: 10, borderColor: "#0F766E" }}>
                  <Space><WalletOutlined /><Text strong>Tante Wallet</Text></Space>
                  <div style={{ marginTop: 14 }}>
                    {virtualAccount ? (
                      <Space direction="vertical" size="small" style={{ width: "100%" }}>
                        <Flex justify="space-between" align="center" wrap gap={8}>
                          <Text type="secondary">Available balance</Text>
                          <Text strong>{formatAmount(virtualAccount.balance, virtualAccount.currency)}</Text>
                        </Flex>
                        {!virtualAccount.active && <Alert type="error" showIcon message="Tante Wallet is inactive" />}
                        {virtualAccount.active && !sameCurrency && (
                          <Alert type="warning" showIcon message="Tante Wallet currency does not match the payment currency" />
                        )}
                        {virtualAccount.active && sameCurrency && virtualAccount.balance < intent.amount && (
                          <>
                            <Alert type="warning" showIcon message="Insufficient wallet balance"
                              description="Add funds to your Tante Wallet before paying." />
                            <Button disabled={submitting || needsRefresh} onClick={() => {
                              if (!pendingTopUp) {
                                setTopUpAmount(Math.ceil((intent.amount - virtualAccount.balance) * 100) / 100);
                              }
                              setTopUpOpen(true);
                            }}>
                              Load funds
                            </Button>
                          </>
                        )}
                        <Button type="primary" loading={submitting} disabled={!canPay || toppingUp} onClick={handlePay}>
                          Pay {formatAmount(intent.amount, intent.currency)}
                        </Button>
                      </Space>
                    ) : accountNotFound ? (
                      <Space direction="vertical" size="small" style={{ width: "100%" }}>
                        <Alert type="info" showIcon message="No Tante Wallet found"
                          description="Set up your Tante Wallet to use it for this payment." />
                        <Button type="primary" loading={creatingAccount} onClick={handleCreateAccount}>
                          Set up Tante Wallet
                        </Button>
                      </Space>
                    ) : (
                      <Alert type="warning" showIcon message="Tante Wallet unavailable"
                        description="Could not load your Tante Wallet. Refresh to try again." />
                    )}
                  </div>
                </Card>
                {paymentProviders.map((provider) => (
                  provider.provider === PaymentProviderType.AIRTEL_MONEY ? (
                    <Card
                      key={provider.id}
                      size="small"
                      hoverable
                      onClick={() => setSelectedProvider(provider.provider)}
                      style={{
                        borderRadius: 10,
                        borderColor: selectedProvider === provider.provider ? "#0F766E" : "#e2e8f0",
                      }}
                    >
                      <Flex justify="space-between" align="center" wrap gap={12}>
                        <Space>
                          {provider.logoUrl && (
                            <img src={provider.logoUrl} alt="" width={36} height={36} style={{ objectFit: "contain" }} />
                          )}
                          <Text strong>{provider.providerName}</Text>
                        </Space>
                        {airtelTransactionId && <Tag color="processing">Payment pending</Tag>}
                      </Flex>
                      <Space direction="vertical" size="small" style={{ width: "100%", marginTop: 14 }}>
                        <Input
                          aria-label="Airtel Money phone number"
                          placeholder="Airtel Money number"
                          value={airtelPhone}
                          disabled={airtelSubmitting || Boolean(airtelTransactionId)}
                          onChange={(event) => setAirtelPhone(event.target.value)}
                        />
                        <Button
                          type="primary"
                          loading={airtelSubmitting}
                          disabled={selectedProvider !== provider.provider || airtelSubmitting || Boolean(airtelTransactionId) || toppingUp}
                          onClick={() => void handleAirtelPay(provider.provider)}
                        >
                          Pay {formatAmount(intent.amount, intent.currency)} with Airtel Money
                        </Button>
                      </Space>
                    </Card>
                  ) : (
                    <Card key={provider.id} size="small" style={{ borderRadius: 10 }}>
                      <Flex justify="space-between" align="center" gap={12}>
                        <Space>
                          {provider.logoUrl && (
                            <img src={provider.logoUrl} alt="" width={36} height={36} style={{ objectFit: "contain" }} />
                          )}
                          <Text strong>{provider.providerName}</Text>
                        </Space>
                        <Tag>Coming soon</Tag>
                      </Flex>
                    </Card>
                  )
                ))}
                {needsRefresh && (
                  <Alert type="warning" showIcon message="Check payment status before trying again"
                    description="The payment result could not be confirmed. Refresh the status to see whether it was completed." />
                )}
                <Button icon={<ReloadOutlined />} disabled={submitting || creatingAccount || toppingUp} onClick={refresh}>Refresh payment details</Button>
              </Space>
              <Modal
                title="Load funds"
                open={topUpOpen}
                onCancel={() => setTopUpOpen(false)}
               // keyboard={!toppingUp}
                footer={ [
                  <Button key="cancel" disabled={toppingUp} onClick={() => setTopUpOpen(false)}>Cancel</Button>,
                  <Button key="confirm" type="primary" loading={toppingUp} onClick={handleTopUp}>
                    {pendingTopUp ? "Retry top-up" : "Top-up"}
                  </Button>,
                ]}
              >
                
                  <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                    
                    <InputNumber id="top-up-amount" min={0.01} max={9999999999.99}
                      precision={2} value={topUpAmount} disabled={toppingUp || !!pendingTopUp}
                      onChange={setTopUpAmount} style={{ width: "100%" }} />
                    {pendingTopUp && (
                      <Alert type="warning" showIcon message="Top-up result not confirmed"
                        description="A retry uses the same transaction reference. Check the balance before retrying." />
                    )}
                  </Space>
               
              </Modal>
            </Card>
          )}
        </Space>
      </div>
    </div>
  );
}
