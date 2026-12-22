import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.klassiqklones.app",
  appName: "Klassiq Klones",
  webDir: "public",
  server: {
    url: "https://www.webdeploy.click",
    cleartext: false,
    androidScheme: "https",
    allowNavigation: [
      "www.webdeploy.click",
      "*.webdeploy.click",
      "*.supabase.co",
      "*.fish.audio",
      "*.newportai.com",
      "*.amazonaws.com",
      "api.newportai.com",
    ],
  },
  android: {
    backgroundColor: "#0a0a0a",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#0a0a0a",
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0a0a0a",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    Camera: {
      permissions: ["camera", "photos"],
    },
  },
};

export default config;
