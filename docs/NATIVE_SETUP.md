# Native Android setup

1. Install Android Studio, Android SDK, platform-tools, and an API 35 emulator.
2. Set `ANDROID_HOME` and add `platform-tools` to PATH so `adb devices` works.
3. Add the Google Mobile Ads application ID to `android/app/src/main/AndroidManifest.xml` using the value from AdMob. Do not use a production ID during testing.
4. Set the public Razorpay test key in `src/config/environment.ts`. Only the public key ID belongs in the app.
5. Put production values behind a release environment/configuration mechanism; never commit secrets or keystores.
6. Run `npm install`, `npm start`, and `npx react-native run-android`.

Payment acceptance must be confirmed by the backend `/orders/payment/verify` endpoint. A successful native checkout callback alone is not an order confirmation.

AdMob must not be rendered on authentication, checkout, payment-result, password, or error-only screens. Premium visibility should be driven by the refreshed backend subscription state.
