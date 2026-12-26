# Phase 0.5 — Mobile foundation

An Expo (React Native) app with the same features as the web app in Phase 0: browse products, open details, register, log in, stay logged in. It talks to the same gateway as the web app.

## What I built

- **`@shopverse/design-tokens`**: one file (`tokens.ts`) with every color and radius. A build script generates the CSS for web and mobile.
- **`apps/mobile`**: Expo SDK 58, Expo Router, NativeWind v5, react-native-reusables, TanStack Query, Zustand, React Hook Form with the shared Zod schemas.
- **Mobile token mode in user-service**: a client that sends `X-Client: mobile` gets its tokens in the JSON body instead of cookies. The web flow did not change.
- **Builds**: an Android dev build and an installable preview APK (both used on a real phone), and an iOS simulator build on EAS.
- **Quality**: ESLint import boundaries for mobile, and Jest tests for the token refresh flow.

## Web vs mobile

| Web                             | Mobile                                                      | What is different                                                   |
| ------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------- |
| `<div>`, `<p>`                  | `<View>`, `<Text>`                                          | Every string must be inside `<Text>`; text styles are not inherited |
| Vite                            | Metro                                                       | Both bundle JS; Metro sends the bundle to the phone                 |
| React Router, routes in code    | Expo Router, routes are files                               | Screens stack on top of each other; the one below stays mounted     |
| Page numbers in the URL         | Infinite scroll (`FlatList`)                                | `FlatList` only renders the rows near the screen                    |
| `localStorage` for the theme    | AsyncStorage                                                | AsyncStorage is async, so the splash screen stays until it is read  |
| httpOnly cookies                | SecureStore + `Authorization: Bearer`                       | No browser to store and send cookies for us                         |
| Same origin, `/api`             | Full URL, `http://localhost:8080/api` through `adb reverse` | "localhost" on a phone is the phone itself; CORS is a browser rule  |
| Deploy = users get it on reload | Build, sign, install                                        | Old versions stay on phones, so the API must keep working for them  |

## Measurements

| What                                                    | Before             | After                                        |
| ------------------------------------------------------- | ------------------ | -------------------------------------------- |
| Pull-to-refresh after scrolling 10 pages                | 10 requests        | 1 request (keep only the first page)         |
| 3 parallel requests with an expired token               | —                  | 3 × 401 → **1** refresh → 3 retries          |
| mongod in tests, WiredTiger cache                       | 7,496 MB (default) | 256 MB                                       |
| Docker rebuild after a lockfile change, M2 (scaffold)   | 76 s               | 640 s                                        |
| Docker rebuild after a lockfile change, M10 (dev build) | 640 s              | 1,894 s                                      |
| Size of each service's `dev` image                      | 884 MB             | 1.57 GB (M2) → 3.72 GB (M10)                 |
| Preview APK build on EAS                                | 3 h 22 min         | 15 min (the first one mostly sat in a queue) |
| Mobile tests (10)                                       | —                  | ~4–10 s                                      |

**Fixed right after this phase.** Two causes: every image installed the whole workspace (React Native too), and `COPY . .` copied 1.4 GB of Gradle output, because Docker reads `.dockerignore`, not `.gitignore`. With `turbo prune --docker` and a fixed `.dockerignore`, the `dev` image went from 3.72 GB to 746 MB, and a mobile-only dependency change rebuilds product-service in 15 s (the install comes from the cache).

## What I learned

### Design tokens and styling

- **Share values, not components.** Web renders DOM and mobile renders native views, so UI code is not shared. Colors, Zod schemas and the API error contract are.
- **Colors are hex, not `oklch`**, because React Native can't parse `oklch`.
- **Dark mode works differently.** Web toggles a `.dark` class on `<html>`. Native has no `<html>`, so its CSS uses `prefers-color-scheme`, which follows the phone (or `Appearance.setColorScheme()`).
- **Metro doesn't watch CSS `@import`s.** After changing a token, restart it with `--clear`, or the classes stay stale.

### Lists and data

- **Refetching an infinite query requests every loaded page again**, one by one. That is why pull-to-refresh sent 10 requests.
- **`initialData` from the list cache** makes the detail screen open instantly, but it can show old data for a moment. A first look at the stale-cache problem of Phase 3.

### Auth on a phone

- **Why not cookies?** httpOnly cookies protect tokens from other scripts on a web page (XSS). A native app has no page and no third-party scripts, and the OS offers something better: **SecureStore**, encrypted with a key held by the Android Keystore / iOS Keychain. AsyncStorage is a plain file: fine for the theme, never for tokens.
- **Each client reads its refresh token from exactly one place.** If the mobile mode fell back to the cookie, an XSS bug on the web could send `X-Client: mobile` and swap the httpOnly cookie for readable tokens.
- **Refresh: 401 and 5xx are different.** 401 = the server says the session is over → delete the tokens. 5xx or no network = we don't know → keep them. Mobile networks drop all the time; deleting on every failure would log people out in every tunnel.
- **Refresh once.** Refresh tokens are single-use, so parallel 401s share one refresh promise. A late 401 that was sent with the old token only retries, because the stored token is already newer.
- **Logs can leak tokens.** pino-http logged `cookie`, `authorization` and `set-cookie` in plain text. They are now `[REDACTED]` in the shared logger.

### Native builds

- **Expo Go vs dev build vs APK.** Expo Go is a ready-made app with a fixed set of native modules. A dev build is _my_ app with my native modules, still loading JS from Metro. A preview APK is a release build with the JS inside: no laptop needed for the code.
- **`android/` and `ios/` are generated.** Native settings live in `app.config.ts` and config plugins, never as edits in those folders.
- **One app id per variant** (`.dev`, `.preview`, none), so all three install side by side.
- **Release builds block `http://`** (Android 9+), debug builds don't. The preview variant allows it for `localhost` only; production is HTTPS only.
- **`EXPO_PUBLIC_*` values end up in the bundle**, readable by anyone with the APK. Never put a secret there.

### Tests and lint

- **Fake the edges, run the real middle.** Only the network (MSW) and the phone's keystore are fake. Mocking `api-client` itself would test the mock.
- **Break the code to test the test.** Breaking `api-client.ts` in 8 ways showed that the guest test still passed with the guest check removed, and that a retry loop made the suite hang instead of fail. Both tests were fixed.
- **Import rules in ESLint, not in my head.** `lib → features → app` is an error now, and so is importing `axios` or `expo-secure-store` outside `lib/`.

## Problems I hit (and why)

- **The product list went blank while scrolling.** The card used `flex-1` in a cell whose height comes from its content. In React Native that means `flexBasis: 0`, so the card collapsed to 44 px (only its padding) and `FlatList` measured wrong heights. Fix: `grow`. I first suspected `removeClippedSubviews`, which was innocent: change one variable at a time.
- **`ninja: manifest 'build.ninja' still dirty after 100 tries`** in the first Android build. pnpm's paths were 257–273 characters, and the ninja 1.10 inside CMake can't read paths over 260 on Windows. Fix: ninja 1.12.1.
- **"Could not reach the server" has several causes:** the gateway is down, `adb reverse tcp:8080 tcp:8080` is missing (it is lost when the phone reconnects), or a release build blocks `http://`. Checking the same URL in the phone's Chrome separates them.
- **`eas` run in the repo root** created a second app config and a new keystore. `eas` and `expo` commands always run in `apps/mobile`.
- **`EPERM … rename` during `pnpm install`** on Windows: a running Metro or Vite holds files in `node_modules`. Stop them first.
- **Service tests timed out** while Docker was running. Raising the timeout did not help. Measuring showed a saturated disk and a 7.5 GB mongod cache. Capping the cache fixed it.

## Limits

- **iOS compiles but was never seen running.** There is no Mac or iPhone here, so the simulator build only proves that it builds. Safe areas, the keyboard and the look are untested.
- **Tests run in Node, not on a phone.** axios uses `fetch` there and `XMLHttpRequest` on the phone, so the refresh _logic_ is tested, not the phone's network layer or the real keystore.
- **NativeWind v5 is a release candidate**, pinned to an exact version. Upgrade when it is stable.
- **Fetchers and `ApiError` exist twice** (web and mobile). Extract a shared package when keeping them in sync starts to hurt.

## Open questions to answer

- A user has the app from six months ago. Which API changes would break it, and how can the backend avoid that?
- Why is a custom header (`X-Client`) safe against a cross-site attack, although any script can send one with curl?
- When is a shared `@shopverse/api` package worth it, and what would it need to know about cookies vs SecureStore?

## Phase 0.5 — done

On an Android phone a user can register, log in, stay logged in after restarting the app, scroll through the 9,048 active products and open details, all through the gateway. Web and mobile take their colors from one `tokens.ts`, and the iOS build compiles on EAS.

Next: **Phase 1 — Observability.** Prometheus + Grafana + k6: put load on this system and measure where it breaks.
