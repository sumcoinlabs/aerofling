import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.aerofling.game",
  appName: "AeroFling",
  webDir: "dist",
  backgroundColor: "#7ec8ff",
  ios: {
    contentInset: "automatic",
    preferredContentMode: "mobile",
    backgroundColor: "#7ec8ff",
    scrollEnabled: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#7ec8ff",
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
