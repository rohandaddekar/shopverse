import type { ConfigContext, ExpoConfig } from "expo/config";

// Expo config as code (replaces app.json). Read by Expo CLI on the LAPTOP
// (expo start, expo prebuild, eas build), never bundled into the app.
// Code instead of JSON so values can depend on the build: one app, three
// variants that install side by side on the same phone.

// Which build are we making? Set by eas.json (`env.APP_VARIANT`) or by hand.
// Unset (expo start, expo run:android) = development.
const VARIANTS = ["development", "preview", "production"] as const;
type Variant = (typeof VARIANTS)[number];

function readVariant(): Variant {
  const value = process.env.APP_VARIANT ?? "development";
  const variant = VARIANTS.find((v) => v === value);
  // Fail fast, like our env.ts: a typo must not build the wrong app.
  if (!variant) {
    throw new Error(
      `APP_VARIANT must be one of ${VARIANTS.join(", ")}, got "${value}"`,
    );
  }
  return variant;
}

const variant = readVariant();

// Android `package` / iOS `bundleIdentifier`: the app's unique id on the
// phone and in the stores (reverse-domain style). A different id per
// variant = a different app, so dev build and APK don't overwrite each other.
// Never change the production id after publishing: the store sees a new app.
const ID_SUFFIX: Record<Variant, string> = {
  development: ".dev",
  preview: ".preview",
  production: "",
};
const NAME_SUFFIX: Record<Variant, string> = {
  development: " (Dev)",
  preview: " (Preview)",
  production: "",
};
const appId = `com.shopverse.app${ID_SUFFIX[variant]}`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `ShopVerse${NAME_SUFFIX[variant]}`,
  slug: "shopverse",
  scheme: "shopverse",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: true,
    bundleIdentifier: appId,
  },
  android: {
    package: appId,
    adaptiveIcon: {
      backgroundColor: "#E6F4FE",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-splash-screen",
    "expo-image",
    "expo-secure-store",
  ],
  experiments: {
    typedRoutes: true,
  },
});
