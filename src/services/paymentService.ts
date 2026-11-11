import RazorpayCheckout from 'react-native-razorpay';
import { orderApi, productSubscriptionApi, subscriptionApi } from '../api/client';
import { environment } from '../config/environment';

const wait = (milliseconds: number) =>
  new Promise<void>(resolve => setTimeout(() => resolve(), milliseconds));

export function getSubscriptionCheckoutError(error: any) {
  const reason = String(
    error?.reason || error?.error?.reason || error?.metadata?.reason || '',
  ).toLowerCase();
  const description = String(
    error?.description || error?.error?.description || error?.message || '',
  );
  const searchableError = `${reason} ${description}`.toLowerCase();

  if (
    searchableError.includes('card_mandate_not_active') ||
    searchableError.includes('card mandate is not active')
  ) {
    return 'This card\'s bank does not support recurring mandates. Use UPI Autopay or another card enabled for recurring payments.';
  }
  if (
    searchableError.includes('card_not_enrolled') ||
    searchableError.includes('not enrolled')
  ) {
    return 'This card is not enabled for recurring payments. Enable online recurring payments with your bank, or use UPI Autopay or another card.';
  }
  if (searchableError.includes('cancel')) {
    return 'Autopay setup was cancelled. No subscription was activated.';
  }
  if (searchableError.includes('timeout')) {
    return 'The bank took too long to confirm Autopay. Check the bank or UPI app, then try again.';
  }
  return description || 'Autopay authorization was not completed. No subscription was activated.';
}

async function reconcileSubscriptionWithRetry(
  subscriptionId: string,
  planId?: number | string,
  attempts = 6,
) {
  let lastError: any;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt > 0) await wait(2000);
    try {
      return await subscriptionApi.reconcile({
        razorpay_subscription_id: subscriptionId,
        plan_id: planId,
      });
    } catch (error) {
      lastError = error;
      try {
        // Razorpay may complete authorization under a replacement mandate ID.
        // Use the same account-level recovery as the Refresh status action.
        return await subscriptionApi.reconcile({});
      } catch (searchError) {
        lastError = searchError;
      }
    }
  }
  throw lastError;
}

export async function payForOrder(order: any, user: any) {
  if (order?.isMock) {
    throw new Error('Razorpay is not configured on the server. Payment was not started.');
  }
  const paymentOrder = order?.order || order;
  const orderId =
    order?.orderId ||
    paymentOrder?.razorpayOrderId ||
    paymentOrder?.razorpay_order_id ||
    paymentOrder?.order_id ||
    paymentOrder?.id;
  if (!orderId) throw new Error('Missing payment order');
  const amount =
    order?.amount ||
    paymentOrder.amount ||
    paymentOrder.total_amount ||
    (paymentOrder.total
      ? Math.round(Number(paymentOrder.total) * 100)
      : undefined);
  if (!amount) throw new Error('Missing payment amount');
  const result = await RazorpayCheckout.open({
    key:
      order?.key ||
      paymentOrder.keyId ||
      paymentOrder.key_id ||
      environment.razorpayKeyId,
    amount,
    currency: paymentOrder.currency || 'INR',
    name: 'Dev Darshan Live',
    description: 'Devotional order',
    order_id: orderId,
    prefill: { name: user?.full_name || '', contact: user?.phone || '' },
    method: {
      card: true,
      netbanking: true,
      upi: true,
      wallet: true,
    },
    theme: { color: '#F59E0B' },
  });
  return orderApi.verify({
    orderId: paymentOrder.id || order?.id,
    razorpay_order_id: result.razorpay_order_id,
    razorpay_payment_id: result.razorpay_payment_id,
    razorpay_signature: result.razorpay_signature,
  });
}

export async function payForSubscription(
  subscription: any,
  plan: any,
  user: any,
) {
  if (subscription?.isMock) {
    throw new Error('Razorpay is not configured on the server. Subscription payment was not started.');
  }
  const paymentSubscription = subscription?.subscription || subscription;
  const subscriptionId =
    paymentSubscription?.razorpaySubscriptionId ||
    paymentSubscription?.razorpay_subscription_id ||
    paymentSubscription?.subscription_id ||
    paymentSubscription?.id;
  if (!subscriptionId) throw new Error('Missing Razorpay subscription');
  if (subscription?.reconcileRequired || paymentSubscription?.reconcileRequired) {
    return reconcileSubscriptionWithRetry(subscriptionId, plan?.id);
  }
  try {
    const result = await RazorpayCheckout.open({
      key:
        subscription?.key ||
        paymentSubscription.key ||
        paymentSubscription.keyId ||
        paymentSubscription.key_id ||
        environment.razorpayKeyId,
      subscription_id: subscriptionId,
      name: 'Dev Darshan Live',
      description: `${plan?.plan_name || 'Premium'} subscription`,
      prefill: { name: user?.full_name || '', contact: user?.phone || '' },
      theme: { color: '#F59E0B' },
    });
    return subscriptionApi.verify({
      razorpay_subscription_id: result.razorpay_subscription_id || subscriptionId,
      razorpay_payment_id: result.razorpay_payment_id,
      razorpay_signature: result.razorpay_signature,
      plan_id: plan?.id,
    });
  } catch (checkoutError: any) {
    try {
      return await reconcileSubscriptionWithRetry(subscriptionId, plan?.id);
    } catch {
    if (String(checkoutError?.error?.description || checkoutError?.description || checkoutError?.message || '').toLowerCase().includes('cancel')) {
      throw new Error('Payment cancelled by user.');
    }
    throw new Error(getSubscriptionCheckoutError(checkoutError));
    }
  }
}

export async function payForProductSubscription(
  orderId: string | number,
  setup: any,
  user: any,
) {
  // Keep this boundary tolerant of both the current API response and older
  // clients/services that pass the full Axios response or snake_case fields.
  const setupData = setup?.data || setup?.subscription || setup;
  if (setupData?.success === false) {
    throw new Error(setupData.message || 'Unable to set up recurring authorization.');
  }
  if (setupData?.alreadyAuthorized || setupData?.already_authorized) {
    return { data: setupData };
  }
  if (setupData?.isMock || setupData?.is_mock) {
    return { data: setupData };
  }
  const subscriptionId =
    setupData?.subscriptionId || setupData?.subscription_id || setupData?.razorpay_subscription_id;
  const key = setupData?.key || setupData?.keyId || setupData?.key_id;
  if (!subscriptionId || !key) {
    throw new Error('Missing recurring subscription setup.');
  }
  const result = await RazorpayCheckout.open({
    key,
    subscription_id: subscriptionId,
    name: 'Dev Darshan Live Store',
    description: '₹1 mandate activation and Dev Darshan Premium subscription',
    prefill: { name: user?.full_name || '', contact: user?.phone || '' },
    theme: { color: '#F59E0B' },
  });
  if (!result?.razorpay_payment_id || !result?.razorpay_signature) {
    throw new Error('Razorpay did not return recurring authorization details.');
  }
  const verification = await productSubscriptionApi.verify({
    orderId,
    razorpay_subscription_id: result.razorpay_subscription_id || subscriptionId,
    razorpay_payment_id: result.razorpay_payment_id,
    razorpay_signature: result.razorpay_signature,
  });
  if (!verification.data?.success) {
    throw new Error(verification.data?.message || 'Recurring authorization could not be verified.');
  }
  return verification;
}
