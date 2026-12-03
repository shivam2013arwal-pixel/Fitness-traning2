import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myfitnesstracker.app',
  appName: 'MY FITNESS TRACKER',
  webDir: 'dist',
  backgroundColor: '#0A0A0B',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0A0A0B',
    buildOptions: {
      keystoreAlias: 'myfitnesstracker',
    },
  },
};

export default config;
