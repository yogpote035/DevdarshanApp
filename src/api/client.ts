import axios from 'axios';
import * as Keychain from 'react-native-keychain';
import { environment } from '../config/environment';

export const API_BASE_URL = environment.apiBaseUrl;
export const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: { 'Content-Type': 'application/json' },
});
let unauthorizedHandler: (() => void) | undefined;
export const setUnauthorizedHandler = (handler?: () => void) => {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = undefined;
  };
};
client.interceptors.request.use(async config => {
  const credentials = await Keychain.getGenericPassword();
  if (credentials)
    config.headers.Authorization = `Bearer ${credentials.password}`;
  return config;
});
client.interceptors.response.use(
  response => response,
  async error => {
    if ([401, 403].includes(error.response?.status)) {
      await Keychain.resetGenericPassword();
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  },
);
export const authApi = {
  login: (identifier: string, password: string) =>
    client.post('/auth/login', { identifier: identifier.trim(), password }),
  register: (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    confirm_password: string;
    referral_code?: string;
  }) => client.post('/auth/register', payload),
  profile: () => client.get('/auth/profile'),
  updateProfile: (payload: { full_name: string; email: string; address: string; current_password?: string; password?: string }) =>
    client.put('/auth/profile', payload),
  deleteAccount: (password: string) => client.delete('/auth/account', { data: { password } }),
  forgotPassword: (email: string) =>
    client.post('/auth/forgot-password', { email: email.trim().toLowerCase() }),
  resetPassword: (payload: object) =>
    client.post('/auth/reset-password', payload),
  logout: () => client.post('/auth/logout'),
};
export const contentApi = {
  home: () => client.get('/home/feed'),
  videos: (params = {}) => client.get('/videos', { params }),
  video: (id: string | number) => client.get(`/videos/${id}`),
  banners: () => client.get('/banners'),
  categories: () => client.get('/categories'),
  settings: () => client.get('/settings'),
};
export const shopApi = {
  products: (params = {}) => client.get('/products', { params }),
  product: (id: string | number) => client.get(`/products/${id}`),
  categories: () => client.get('/product-categories'),
  cart: () => client.get('/cart'),
  add: (productId: number, quantity = 1) =>
    client.post('/cart', { productId, quantity }),
  update: (itemId: number, quantity: number) =>
    client.put(`/cart/${itemId}`, { quantity }),
  remove: (itemId: number) => client.delete(`/cart/${itemId}`),
  clear: () => client.delete('/cart'),
};
export const orderApi = {
  list: () => client.get('/orders'),
  get: (id: string | number) => client.get(`/orders/${id}`),
  preview: () => client.post('/orders/preview'),
  create: (payload: object) => client.post('/orders/create', payload),
  verify: (payload: object) => client.post('/orders/payment/verify', payload),
  cancel: (id: string | number, reason = 'Payment cancelled by user') => client.post(`/orders/${id}/cancel`, { reason }),
};
export const storeApi = {
  list: () => client.get('/stores'),
};
export const productSubscriptionApi = {
  list: () => client.get('/product-subscriptions'),
  setup: (orderId: string | number) =>
    client.post(`/orders/${orderId}/subscription/setup`),
  verify: (payload: object) =>
    client.post('/product-subscriptions/verify', payload),
  cancel: (id: string | number, reason = '') =>
    client.post(`/product-subscriptions/${id}/cancel`, { reason }),
};
export const subscriptionApi = {
  plans: () => client.get('/home/feed'),
  current: () => client.get('/payments/subscriptions/current'),
  create: (plan_id: number) =>
    client.post('/payments/create-subscription', { plan_id }),
  verify: (payload: object) =>
    client.post('/payments/verify-subscription', payload),
  reconcile: (payload: object = {}) =>
    client.post('/payments/reconcile-subscription', payload),
  cancel: (id: string | number) =>
    client.post(`/payments/subscriptions/${id}/cancel`),
};
export const userApi = {
  notifications: () => client.get('/notifications'),
  markRead: (id: number) => client.post(`/notifications/${id}/read`),
  readAll: () => client.post('/notifications/read-all'),
  contact: (payload: object) => client.post('/contact', payload),
  history: () => client.get('/history'),
  favorites: () => client.get('/favorites'),
  toggleFavorite: (video_id: string | number) =>
    client.post('/favorites/toggle', { video_id: String(video_id) }),
  commissions: () => client.get('/withdrawals/commissions'),
  withdrawals: () => client.get('/withdrawals'),
  createWithdrawal: (payload: FormData) =>
    client.post('/withdrawals', payload),
};
