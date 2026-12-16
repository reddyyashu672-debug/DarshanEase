const crypto = require('crypto');
const Razorpay = require('razorpay');
const { env } = require('./env');
const ApiError = require('../utils/ApiError');

let cachedClient = null;
let cachedKeyPair = '';
let cachedMethodsResult = null;
let cachedMethodsExpiry = 0;

const ALLOWED_PREFERRED_METHODS = [
  'all',
  'upi',
  'debit_card',
  'credit_card',
  'netbanking',
  'wallet',
  'emi',
  'paylater',
];

const PAYMENT_METHOD_CATALOG = [
  {
    id: 'all',
    label: 'All Supported Methods',
    subtitle: 'UPI, Debit/Credit Cards, Net Banking, Wallets & more in Razorpay',
    icon: 'bi-grid-fill',
    razorpayMethod: null,
  },
  {
    id: 'upi',
    label: 'UPI Payments',
    subtitle: 'PhonePe, Google Pay (GPay), Paytm, BHIM & UPI QR',
    apps: ['PhonePe', 'Google Pay', 'Paytm', 'BHIM UPI', 'Any UPI ID / QR'],
    icon: 'bi-upc-scan',
    razorpayMethod: 'upi',
  },
  {
    id: 'debit_card',
    label: 'Debit Cards',
    subtitle: 'Visa, Mastercard, RuPay & Maestro Debit Cards',
    icon: 'bi-credit-card',
    razorpayMethod: 'card',
  },
  {
    id: 'credit_card',
    label: 'Credit Cards',
    subtitle: 'Visa, Mastercard, RuPay, Diners & Amex Credit Cards',
    icon: 'bi-credit-card-2-front',
    razorpayMethod: 'card',
  },
  {
    id: 'netbanking',
    label: 'Net Banking',
    subtitle: 'Major Indian banks (SBI, HDFC, ICICI, Axis, Kotak & more)',
    icon: 'bi-bank',
    razorpayMethod: 'netbanking',
  },
  {
    id: 'wallet',
    label: 'Wallets & Other Methods',
    subtitle: 'Supported mobile wallets, EMI & Pay Later options',
    icon: 'bi-wallet2',
    razorpayMethod: 'wallet',
  },
];

/**
 * Ensures Razorpay is configured strictly in TEST MODE (`rzp_test_...`) and never uses live keys.
 */
const assertRazorpayTestModeReady = ({
  keyId = env.razorpayKeyId,
  keySecret = env.razorpayKeySecret,
  mode = env.razorpayMode,
} = {}) => {
  if (mode !== 'test') {
    throw new ApiError(
      503,
      'Live payments are disabled. DarshanEase is currently restricted to Razorpay TEST MODE.'
    );
  }

  if (!keyId || !keySecret) {
    throw new ApiError(
      503,
      'Razorpay TEST MODE keys are not configured on the server. Set RAZORPAY_KEY_ID (rzp_test_...) and RAZORPAY_KEY_SECRET in server/.env.'
    );
  }

  if (!keyId.startsWith('rzp_test_')) {
    throw new ApiError(
      503,
      'Invalid Razorpay key for TEST MODE. Only test keys beginning with rzp_test_ are permitted.'
    );
  }
};

/**
 * Returns a configured Razorpay SDK client strictly initialized with TEST MODE credentials.
 */
const getRazorpayClient = () => {
  assertRazorpayTestModeReady();
  const pairKey = `${env.razorpayKeyId}:${env.razorpayKeySecret}`;

  if (!cachedClient || cachedKeyPair !== pairKey) {
    cachedClient = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
    cachedKeyPair = pairKey;
  }

  return cachedClient;
};

/**
 * Timing-safe HMAC-SHA256 verification helper.
 */
const verifyHmacSha256 = (payloadBufferOrString, providedHex, secret) => {
  if (!secret || !providedHex || typeof providedHex !== 'string') {
    return false;
  }

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(payloadBufferOrString)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(providedHex.trim(), 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

/**
 * Verifies Razorpay Checkout signature (`razorpay_order_id|razorpay_payment_id`).
 */
const verifyRazorpayPaymentSignature = ({
  orderId,
  paymentId,
  signature,
  keySecret = env.razorpayKeySecret,
}) => {
  if (!orderId || !paymentId || !signature || !keySecret) {
    return false;
  }
  return verifyHmacSha256(`${orderId}|${paymentId}`, signature, keySecret);
};

/**
 * Verifies Razorpay webhook signature (`x-razorpay-signature`) against exact raw request body.
 */
const verifyRazorpayWebhookSignature = ({
  rawBody,
  signature,
  webhookSecret = env.razorpayWebhookSecret,
}) => {
  if (!rawBody || !signature || !webhookSecret) {
    return false;
  }
  return verifyHmacSha256(rawBody, signature, webhookSecret);
};

/**
 * Normalizes a Razorpay payment entity (from payments.fetch or webhook payload)
 * into safe, non-sensitive display metadata.
 */
const normalizeRazorpayPaymentDetails = (paymentEntity, fallbackPreferred = 'all') => {
  if (!paymentEntity || typeof paymentEntity !== 'object') {
    const fallbackLabels = {
      upi: 'UPI (Razorpay Test)',
      debit_card: 'Debit Card (Razorpay Test)',
      credit_card: 'Credit Card (Razorpay Test)',
      netbanking: 'Net Banking (Razorpay Test)',
      wallet: 'Wallet (Razorpay Test)',
      emi: 'EMI (Razorpay Test)',
      paylater: 'Pay Later (Razorpay Test)',
      all: 'Razorpay Test Checkout',
    };
    return {
      method: fallbackPreferred === 'all' ? 'other' : fallbackPreferred,
      methodLabel: fallbackLabels[fallbackPreferred] || 'Razorpay Test Checkout',
      methodDetails: {
        vpa: '',
        bank: '',
        wallet: '',
        cardNetwork: '',
        cardType: '',
        cardLast4: '',
      },
    };
  }

  const rawMethod = String(paymentEntity.method || '').toLowerCase();
  const card = paymentEntity.card || {};
  const cardType = String(card.type || '').toLowerCase();
  const cardNetwork = card.network || '';
  const cardLast4 = card.last4 || '';
  const vpa = paymentEntity.vpa || paymentEntity.upi?.vpa || '';
  const bank = paymentEntity.bank || '';
  const wallet = paymentEntity.wallet || '';

  let normalizedMethod = 'other';
  let methodLabel = 'Razorpay Test Checkout';

  if (rawMethod === 'upi') {
    normalizedMethod = 'upi';
    methodLabel = vpa ? `UPI (${vpa})` : 'UPI (PhonePe / Google Pay / UPI)';
  } else if (rawMethod === 'card') {
    if (cardType === 'debit') {
      normalizedMethod = 'debit_card';
      methodLabel = `${cardNetwork ? `${cardNetwork} ` : ''}Debit Card${cardLast4 ? ` •••• ${cardLast4}` : ''}`;
    } else if (cardType === 'credit') {
      normalizedMethod = 'credit_card';
      methodLabel = `${cardNetwork ? `${cardNetwork} ` : ''}Credit Card${cardLast4 ? ` •••• ${cardLast4}` : ''}`;
    } else {
      normalizedMethod = 'card';
      methodLabel = `${cardNetwork ? `${cardNetwork} ` : ''}Card${cardLast4 ? ` •••• ${cardLast4}` : ''}`;
    }
  } else if (rawMethod === 'netbanking') {
    normalizedMethod = 'netbanking';
    methodLabel = bank ? `Net Banking (${bank})` : 'Net Banking';
  } else if (rawMethod === 'wallet') {
    normalizedMethod = 'wallet';
    methodLabel = wallet ? `Wallet (${wallet})` : 'Mobile Wallet';
  } else if (rawMethod === 'emi') {
    normalizedMethod = 'emi';
    methodLabel = 'EMI';
  } else if (rawMethod === 'paylater') {
    normalizedMethod = 'paylater';
    methodLabel = 'Pay Later';
  }

  return {
    method: normalizedMethod,
    methodLabel: methodLabel.trim(),
    methodDetails: {
      vpa: String(vpa || ''),
      bank: String(bank || ''),
      wallet: String(wallet || ''),
      cardNetwork: String(cardNetwork || ''),
      cardType: String(cardType || ''),
      cardLast4: String(cardLast4 || ''),
    },
  };
};

/**
 * Safely retrieves verified Razorpay payment instrument details after signature verification.
 */
const fetchRazorpayPaymentDetails = async (
  paymentId,
  fallbackPreferred = 'all',
  razorpayClientOverride = null
) => {
  if (!paymentId) {
    return normalizeRazorpayPaymentDetails(null, fallbackPreferred);
  }

  try {
    const client =
      razorpayClientOverride ||
      (env.razorpayKeyId && env.razorpayKeySecret ? getRazorpayClient() : null);

    if (client?.payments && typeof client.payments.fetch === 'function') {
      const entity = await client.payments.fetch(paymentId);
      return normalizeRazorpayPaymentDetails(entity, fallbackPreferred);
    }
  } catch {
    // Do not block confirmed signature verification if optional metadata lookup fails
  }

  return normalizeRazorpayPaymentDetails(null, fallbackPreferred);
};

/**
 * Discovers payment methods enabled on the configured Razorpay TEST MODE account
 * via Razorpay's official `/v1/methods` endpoint, without exposing secrets.
 */
const fetchGatewayPaymentMethods = async ({
  keyId = env.razorpayKeyId,
  keySecret = env.razorpayKeySecret,
  mode = env.razorpayMode,
  fetchImpl = fetch,
} = {}) => {
  const isConfigured = Boolean(
    mode === 'test' && keyId && keySecret && keyId.startsWith('rzp_test_')
  );

  if (!isConfigured) {
    return {
      gateway: 'razorpay',
      mode: 'test',
      configured: false,
      source: 'unconfigured',
      message:
        'Razorpay TEST MODE keys (RAZORPAY_KEY_ID=rzp_test_... and RAZORPAY_KEY_SECRET) are not configured in server/.env yet. Enabled methods will load automatically once keys are set.',
      methods: PAYMENT_METHOD_CATALOG.map((item) => ({
        ...item,
        enabled: false,
        requiresGatewayConfig: true,
      })),
      accountCapabilities: {
        upi: false,
        upiApps: [],
        debitCard: false,
        creditCard: false,
        netbankingBanksCount: 0,
        wallets: [],
        emi: false,
        paylater: false,
      },
    };
  }

  if (cachedMethodsResult && cachedMethodsResult.keyId === keyId && Date.now() < cachedMethodsExpiry) {
    return cachedMethodsResult.payload;
  }

  let raw = null;
  try {
    const res = await fetchImpl(
      `https://api.razorpay.com/v1/methods?key_id=${encodeURIComponent(keyId)}`
    );
    if (res.ok) {
      raw = await res.json();
    }
  } catch {
    raw = null;
  }

  if (!raw) {
    return {
      gateway: 'razorpay',
      mode: 'test',
      configured: true,
      source: 'gateway_fallback',
      message:
        'Razorpay TEST MODE is configured, but live method metadata could not be refreshed right now. All standard Razorpay methods remain available inside Checkout.',
      methods: PAYMENT_METHOD_CATALOG.map((item) => ({
        ...item,
        enabled: true,
      })),
      accountCapabilities: {
        upi: true,
        upiApps: ['PhonePe', 'Google Pay', 'Paytm', 'BHIM UPI'],
        debitCard: true,
        creditCard: true,
        netbankingBanksCount: 0,
        wallets: [],
        emi: false,
        paylater: false,
      },
    };
  }

  const upiEnabled = Boolean(raw.upi);
  const upiApps = Array.isArray(raw.upi_intent) ? raw.upi_intent : upiEnabled ? ['PhonePe', 'Google Pay', 'Paytm', 'BHIM UPI'] : [];
  const cardEnabled = Boolean(raw.card);
  const debitEnabled = cardEnabled && (raw.card_subtype?.debit !== false);
  const creditEnabled = cardEnabled && (raw.card_subtype?.credit !== false);
  const netbankingMap = raw.netbanking && typeof raw.netbanking === 'object' ? raw.netbanking : {};
  const netbankingBanksCount = Object.keys(netbankingMap).length;
  const netbankingEnabled = netbankingBanksCount > 0;
  const walletMap = raw.wallet && typeof raw.wallet === 'object' ? raw.wallet : {};
  const enabledWallets = Object.keys(walletMap).filter((k) => Boolean(walletMap[k]));
  const emiEnabled = Boolean(raw.emi);
  const paylaterEnabled = Boolean(raw.paylater && Object.values(raw.paylater).some(Boolean));
  const otherEnabled = enabledWallets.length > 0 || emiEnabled || paylaterEnabled;

  const methods = PAYMENT_METHOD_CATALOG.map((item) => {
    if (item.id === 'all') {
      return {
        ...item,
        enabled: upiEnabled || debitEnabled || creditEnabled || netbankingEnabled || otherEnabled,
      };
    }
    if (item.id === 'upi') {
      return {
        ...item,
        enabled: upiEnabled,
        apps: upiApps.length > 0 ? upiApps : item.apps,
      };
    }
    if (item.id === 'debit_card') {
      return { ...item, enabled: debitEnabled };
    }
    if (item.id === 'credit_card') {
      return { ...item, enabled: creditEnabled };
    }
    if (item.id === 'netbanking') {
      return {
        ...item,
        enabled: netbankingEnabled,
        banksCount: netbankingBanksCount,
        sampleBanks: Object.values(netbankingMap).slice(0, 6),
      };
    }
    if (item.id === 'wallet') {
      return {
        ...item,
        enabled: otherEnabled,
        wallets: enabledWallets,
        emiEnabled,
        paylaterEnabled,
      };
    }
    return { ...item, enabled: false };
  });

  const payload = {
    gateway: 'razorpay',
    mode: 'test',
    configured: true,
    source: 'razorpay_methods_api',
    message: 'Live payment methods verified from your Razorpay TEST MODE account.',
    methods,
    accountCapabilities: {
      upi: upiEnabled,
      upiApps,
      debitCard: debitEnabled,
      creditCard: creditEnabled,
      netbankingBanksCount,
      wallets: enabledWallets,
      emi: emiEnabled,
      paylater: paylaterEnabled,
    },
  };

  cachedMethodsResult = { keyId, payload };
  cachedMethodsExpiry = Date.now() + 5 * 60 * 1000;
  return payload;
};

module.exports = {
  ALLOWED_PREFERRED_METHODS,
  assertRazorpayTestModeReady,
  getRazorpayClient,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  normalizeRazorpayPaymentDetails,
  fetchRazorpayPaymentDetails,
  fetchGatewayPaymentMethods,
};
