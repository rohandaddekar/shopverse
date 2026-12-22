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

// Release builds block plain http:// (Android 9+). The preview APK talks to
// the local gateway (http://localhost:8080 through `adb reverse`), so it may
// use cleartext to localhost ONLY. Production gets no exception (HTTPS only);
// debug builds already allow cleartext through their debug manifest.
// A local plugin is referenced by path (Expo requires the file itself);
// a local import here fails (Expo's config loader can't resolve it).
const variantPlugins: NonNullable<ExpoConfig["plugins"]> =
  variant === "preview"
    ? [["./plugins/with-cleartext-domains.cjs", { domains: ["localhost"] }]]
    : [];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `ShopVerse${NAME_SUFFIX[variant]}`,
  slug: "shopverse",
  // Expo account that owns the project on expo.dev (EAS Build, later EAS Update).
  owner: "rohandaddekar",
  scheme: "shopverse",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: true,
    bundleIdentifier: appId,
    // Export compliance (asked by EAS / App Store Connect): the app only uses
    // the OS's standard encryption (HTTPS/TLS, Keychain via SecureStore),
    // which is exempt. Set here so the question isn't asked on every build.
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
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
    ...variantPlugins,
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: {
      // Links this app to its EAS project (from `eas init`). Not a secret.
      projectId: "2f3da68d-6980-4903-8c7e-83a5406e88bf",
    },
  },
});
