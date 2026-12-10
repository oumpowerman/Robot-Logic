/**
 * Capacitor Configuration — RoboLogic Studio (Android & iOS Native Wrapper)
 *
 * Build steps after cloning locally:
 *   1. Set VITE_API_BASE_URL="https://your-production-domain.com" in .env
 *   2. npm run build
 *   3. npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
 *   4. npx cap add android && npx cap add ios
 *   5. npx cap sync
 *   6. npx cap open android  (Android Studio) / npx cap open ios (Xcode)
 */
const config = {
  appId: 'th.robologic.studio',
  appName: 'RoboLogic Studio',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: false,
  },
  ios: {
    contentInset: 'automatic',
    allowsLinkPreview: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT',
      backgroundColor: '#FFFFFF',
    },
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#F7F9FF',
      showSpinner: false,
    },
  },
};

export default config;
