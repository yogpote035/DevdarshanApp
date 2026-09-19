# Dev Darshan Live Mobile Migration

## Source and runtime

- Frontend source: `D:/Dev Darshan Project/dev darshan original code/frontend`
- Reused backend: `D:/Dev Darshan Project/dev darshan original code/backend`
- Mobile runtime: React Native CLI 0.87.1, native Android project, no WebView.
- Production API base: `https://api.devdarshanlive.com/api`
- Local backend port: `5000` (use `10.0.2.2:5000` for Android emulator or the laptop LAN IP for a physical device).

## API map

| Feature | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/logout`; `GET /auth/profile` |
| Home/content | `GET /home/feed`, `/banners`, `/categories`, `/videos`, `/videos/:id`, `/settings`, `/ads` |
| Engagement | `GET /history`, `POST /history`; `GET /favorites`, `POST /favorites/toggle` |
| Shop | `GET /products`, `/products/:id`, `/product-categories` |
| Cart | `GET /cart`, `POST /cart`, `PUT /cart/:itemId`, `DELETE /cart/:itemId`, `DELETE /cart` |
| Orders | `GET /orders`, `/orders/:id`; `POST /orders/preview`, `/orders/create`, `/orders/payment/verify` |
| Membership subscription | `POST /payments/create-subscription`, `/payments/verify-subscription`; `GET /payments/subscriptions/current`; `POST /payments/subscriptions/:id/cancel` |
| Product subscription | `POST /orders/:id/subscription/setup`; `GET /product-subscriptions`; `POST /product-subscriptions/verify`, `/:id/cancel` |
| User services | `GET /notifications`, `POST /notifications/:id/read`, `/notifications/read-all`; `POST /contact`; referrals via `/withdrawals` and `/withdrawals/commissions` |

## Security decisions

- The mobile client stores only the JWT in native Keychain/Keystore-backed storage; passwords and server secrets are never stored.
- Product totals and payment verification remain backend-owned.
- Razorpay secret/webhook/database/JWT signing secrets must remain server-side.
- Client-side 401/403 handling will clear the native session and return to authentication.

## Remaining implementation phases

Authentication restoration and registration, full content screens, cart/checkout/order flow, Razorpay native checkout, membership/product subscriptions, AdMob consent/test ads, profile/referrals/support/notifications/policies, then Android build and device validation.
