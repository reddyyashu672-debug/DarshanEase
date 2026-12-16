const RAZORPAY_CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let checkoutLoadPromise = null;

export const PAYMENT_METHOD_LABELS = {
  all: 'All Supported Methods (Razorpay)',
  upi: 'UPI (PhonePe, GPay, Paytm, BHIM)',
  debit_card: 'Debit Card',
  credit_card: 'Credit Card',
  netbanking: 'Net Banking',
  wallet: 'Wallets & Other Supported Methods',
  emi: 'EMI',
  paylater: 'Pay Later',
};

/**
 * Dynamically loads Razorpay's official Checkout script on demand.
 */
export const loadRazorpayCheckoutScript = () => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }

  if (typeof window.Razorpay === 'function') {
    return Promise.resolve(true);
  }

  if (checkoutLoadPromise) {
    return checkoutLoadPromise;
  }

  checkoutLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_CHECKOUT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener(
        'error',
        () => {
          checkoutLoadPromise = null;
          reject(new Error('Unable to load Razorpay Checkout script.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      checkoutLoadPromise = null;
      reject(
        new Error(
          'Unable to load Razorpay Checkout. Please check your internet connection and retry.'
        )
      );
    };
    document.body.appendChild(script);
  });

  return checkoutLoadPromise;
};

/**
 * Maps DarshanEase's selected Indian payment method preference to Razorpay's
 * official Checkout `prefill.method` and `config.display` block configuration.
 */
export const buildRazorpayMethodConfig = (preferredMethod = 'all') => {
  switch (preferredMethod) {
    case 'upi':
      return {
        prefillMethod: 'upi',
        config: {
          display: {
            blocks: {
              preferred_upi: {
                name: 'Pay via UPI (PhonePe, Google Pay, Paytm, BHIM)',
                instruments: [{ method: 'upi' }],
              },
            },
            sequence: ['block.preferred_upi'],
            preferences: { show_default_blocks: true },
          },
        },
      };
    case 'debit_card':
      return {
        prefillMethod: 'card',
        config: {
          display: {
            blocks: {
              preferred_debit: {
                name: 'Pay via Debit Card',
                instruments: [{ method: 'card', types: ['debit'] }],
              },
            },
            sequence: ['block.preferred_debit'],
            preferences: { show_default_blocks: true },
          },
        },
      };
    case 'credit_card':
      return {
        prefillMethod: 'card',
        config: {
          display: {
            blocks: {
              preferred_credit: {
                name: 'Pay via Credit Card',
                instruments: [{ method: 'card', types: ['credit'] }],
              },
            },
            sequence: ['block.preferred_credit'],
            preferences: { show_default_blocks: true },
          },
        },
      };
    case 'netbanking':
      return {
        prefillMethod: 'netbanking',
        config: {
          display: {
            blocks: {
              preferred_netbanking: {
                name: 'Pay via Net Banking',
                instruments: [{ method: 'netbanking' }],
              },
            },
            sequence: ['block.preferred_netbanking'],
            preferences: { show_default_blocks: true },
          },
        },
      };
    case 'wallet':
    case 'emi':
    case 'paylater':
      return {
        prefillMethod: preferredMethod,
        config: {
          display: {
            blocks: {
              preferred_other: {
                name: 'Wallets, EMI & Pay Later',
                instruments: [
                  { method: 'wallet' },
                  { method: 'emi' },
                  { method: 'paylater' },
                ],
              },
            },
            sequence: ['block.preferred_other'],
            preferences: { show_default_blocks: true },
          },
        },
      };
    default:
      return {
        prefillMethod: undefined,
        config: undefined,
      };
  }
};

/**
 * Opens the Razorpay Checkout popup strictly using a backend-issued TEST MODE key and order,
 * configured for the devotee's preferred Indian payment method.
 */
export const openRazorpayTestCheckout = async ({
  paymentOrder,
  booking,
  preferredMethod,
  onSuccess,
  onFailure,
  onDismiss,
}) => {
  if (!paymentOrder?.keyId || !paymentOrder?.orderId) {
    throw new Error('Payment order details are incomplete.');
  }

  if (!paymentOrder.keyId.startsWith('rzp_test_')) {
    throw new Error('Only Razorpay TEST MODE keys are allowed in DarshanEase.');
  }

  await loadRazorpayCheckoutScript();

  const chosenMethod = preferredMethod || paymentOrder.preferredMethod || 'all';
  const { prefillMethod, config } = buildRazorpayMethodConfig(chosenMethod);

  return new Promise((resolve) => {
    let settled = false;

    const checkoutOptions = {
      key: paymentOrder.keyId,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency || 'INR',
      name: 'DarshanEase (Test Mode)',
      description: `${booking.temple?.name || 'Sacred Place'} - ${
        booking.darshanService?.name || booking.darshanType
      }`,
      order_id: paymentOrder.orderId,
      prefill: {
        name: booking.devoteeDetails?.fullName || '',
        email: booking.devoteeDetails?.email || '',
        contact: booking.devoteeDetails?.phone || '',
        ...(prefillMethod ? { method: prefillMethod } : {}),
      },
      notes: {
        bookingCode: booking.bookingCode,
        preferredMethod: chosenMethod,
        mode: 'test',
      },
      theme: {
        color: '#6b1d1d',
      },
      ...(config ? { config } : {}),
      handler: async (response) => {
        if (settled) return;
        settled = true;
        try {
          await onSuccess?.(response);
        } finally {
          resolve({ status: 'handler_invoked', response });
        }
      },
      modal: {
        ondismiss: async () => {
          if (settled) return;
          settled = true;
          try {
            await onDismiss?.();
          } finally {
            resolve({ status: 'dismissed' });
          }
        },
      },
    };

    const rzp = new window.Razorpay(checkoutOptions);

    rzp.on('payment.failed', async (failureEvent) => {
      if (settled) return;
      settled = true;
      try {
        await onFailure?.(failureEvent?.error || {});
      } finally {
        resolve({ status: 'failed', error: failureEvent?.error });
      }
    });

    rzp.open();
  });
};
