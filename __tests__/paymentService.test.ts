import RazorpayCheckout from 'react-native-razorpay';
import { productSubscriptionApi, subscriptionApi } from '../src/api/client';
import {
  payForOrder,
  payForProductSubscription,
  payForSubscription,
  getSubscriptionCheckoutError,
} from '../src/services/paymentService';

beforeEach(() => jest.clearAllMocks());

test('explains issuer recurring mandate rejection instead of reporting a false app error', () => {
  expect(getSubscriptionCheckoutError({ reason: 'card_mandate_not_active' }))
    .toContain('Use UPI Autopay');
  expect(getSubscriptionCheckoutError({ error: { reason: 'card_not_enrolled' } }))
    .toContain('not enabled for recurring payments');
});

test('does not open Razorpay for a backend mock order', async () => {
  await expect(payForOrder({ isMock: true }, {})).rejects.toThrow('not configured');
  expect(RazorpayCheckout.open).not.toHaveBeenCalled();
});

test('does not open Razorpay for a backend mock subscription', async () => {
  await expect(payForSubscription({ isMock: true }, { id: 2 }, {})).rejects.toThrow('not configured');
  expect(RazorpayCheckout.open).not.toHaveBeenCalled();
});

test('uses the public key and subscription ID returned by the backend', async () => {
  (RazorpayCheckout.open as jest.Mock).mockResolvedValue({
    razorpay_subscription_id: 'sub_test_123',
    razorpay_payment_id: 'pay_test_123',
    razorpay_signature: 'signature',
  });
  const verify = jest.spyOn(subscriptionApi, 'verify').mockResolvedValue({ data: { success: true } } as any);

  await payForSubscription(
    { key: 'rzp_test_from_server', subscription_id: 'sub_test_123' },
    { id: 2, plan_name: 'Premium' },
    {},
  );

  expect(RazorpayCheckout.open).toHaveBeenCalledWith(
    expect.objectContaining({ key: 'rzp_test_from_server', subscription_id: 'sub_test_123' }),
  );
  expect(verify).toHaveBeenCalledWith(expect.objectContaining({
    razorpay_subscription_id: 'sub_test_123',
    razorpay_payment_id: 'pay_test_123',
  }));
  verify.mockRestore();
});

test('retries reconciliation when Android reports an error before mandate activation', async () => {
  jest.useFakeTimers();
  const checkoutError = new Error('Auto authorization failed');
  (RazorpayCheckout.open as jest.Mock).mockRejectedValue(checkoutError);
  const reconcile = jest
    .spyOn(subscriptionApi, 'reconcile')
    .mockRejectedValueOnce(new Error('Mandate is still pending'))
    .mockResolvedValueOnce({ data: { success: true } } as any);

  const payment = payForSubscription(
    { key: 'rzp_test_from_server', subscription_id: 'sub_delayed_123' },
    { id: 11, plan_name: 'Yearly' },
    {},
  );
  await expect(payment).resolves.toEqual({ data: { success: true } });
  expect(reconcile).toHaveBeenCalledTimes(2);
  expect(reconcile).toHaveBeenLastCalledWith({});
  reconcile.mockRestore();
  jest.useRealTimers();
});

test('verifies a product subscription after native authorization', async () => {
  (RazorpayCheckout.open as jest.Mock).mockResolvedValue({
    razorpay_subscription_id: 'sub_product_123',
    razorpay_payment_id: 'pay_product_123',
    razorpay_signature: 'product_signature',
  });
  const verifiedResponse = { data: { success: true, subscription: { id: 4 } } };
  const verify = jest
    .spyOn(productSubscriptionApi, 'verify')
    .mockResolvedValue(verifiedResponse as any);

  const result = await payForProductSubscription(
    42,
    { key: 'rzp_test_product_from_server', subscriptionId: 'sub_product_123' },
    { full_name: 'Devotee', phone: '9876543210' },
  );

  expect(RazorpayCheckout.open).toHaveBeenCalledWith(
    expect.objectContaining({
      key: 'rzp_test_product_from_server',
      subscription_id: 'sub_product_123',
      prefill: expect.objectContaining({ name: 'Devotee', contact: '9876543210' }),
    }),
  );
  expect(verify).toHaveBeenCalledWith({
    orderId: 42,
    razorpay_subscription_id: 'sub_product_123',
    razorpay_payment_id: 'pay_product_123',
    razorpay_signature: 'product_signature',
  });
  expect(result).toBe(verifiedResponse);
  verify.mockRestore();
});

test('accepts a backend-confirmed mock product mandate without opening Razorpay', async () => {
  const verify = jest.spyOn(productSubscriptionApi, 'verify');

  await expect(
    payForProductSubscription(42, { isMock: true }, {}),
  ).resolves.toEqual({ data: { isMock: true } });

  expect(RazorpayCheckout.open).not.toHaveBeenCalled();
  expect(verify).not.toHaveBeenCalled();
  verify.mockRestore();
});

test('resumes an already authenticated product mandate without reopening Razorpay', async () => {
  const setup = { alreadyAuthorized: true, order: { id: 42 } };

  await expect(payForProductSubscription(42, setup, {}))
    .resolves.toEqual({ data: setup });

  expect(RazorpayCheckout.open).not.toHaveBeenCalled();
});

test('normalizes wrapped snake-case product mandate setup without changing verify payload', async () => {
  (RazorpayCheckout.open as jest.Mock).mockResolvedValue({
    razorpay_payment_id: 'pay_wrapped_123',
    razorpay_signature: 'wrapped_signature',
  });
  const verify = jest
    .spyOn(productSubscriptionApi, 'verify')
    .mockResolvedValue({ data: { success: true } } as any);

  await payForProductSubscription(
    91,
    { data: { key_id: 'rzp_test_wrapped', razorpay_subscription_id: 'sub_wrapped_123' } },
    {},
  );

  expect(RazorpayCheckout.open).toHaveBeenCalledWith(
    expect.objectContaining({ key: 'rzp_test_wrapped', subscription_id: 'sub_wrapped_123' }),
  );
  expect(verify).toHaveBeenCalledWith({
    orderId: 91,
    razorpay_subscription_id: 'sub_wrapped_123',
    razorpay_payment_id: 'pay_wrapped_123',
    razorpay_signature: 'wrapped_signature',
  });
  verify.mockRestore();
});

test('surfaces a backend setup rejection before opening Razorpay', async () => {
  await expect(
    payForProductSubscription(42, { success: false, message: 'Offer is unavailable.' }, {}),
  ).rejects.toThrow('Offer is unavailable.');

  expect(RazorpayCheckout.open).not.toHaveBeenCalled();
});
