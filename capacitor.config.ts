import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.techjagannath.tapaxe',
  appName: 'TAPAXE',
  webDir: 'dist/digital-identification-techjagannath/browser',
  android: {
    // Prevents Android WebView from halting background-geolocation callbacks after 5 minutes.
    useLegacyBridge: true
  }
};

export default config;
