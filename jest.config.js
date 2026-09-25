module.exports = {
  preset: '@react-native/jest-preset',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native|@react-navigation|react-native-drawer-layout|react-native-reanimated|react-native-worklets|react-native-safe-area-context|react-native-screens|react-native-gesture-handler|react-native-vector-icons|react-native-webview)/)',
  ],
  moduleNameMapper: {
    '^@react-navigation/drawer$': '<rootDir>/__mocks__/react-navigation-drawer.js',
    '^react-native-webview$': '<rootDir>/__mocks__/react-native-webview.js',
    '^react-native-razorpay$': '<rootDir>/__mocks__/react-native-razorpay.js',
    '^react-native-google-mobile-ads$': '<rootDir>/__mocks__/react-native-google-mobile-ads.js',
    '^react-native-image-picker$': '<rootDir>/__mocks__/react-native-image-picker.js',
    '^react-native-gesture-handler$': '<rootDir>/__mocks__/react-native-gesture-handler.js',
    '^@react-native-clipboard/clipboard$': '<rootDir>/__mocks__/react-native-clipboard.js',
  },
};
