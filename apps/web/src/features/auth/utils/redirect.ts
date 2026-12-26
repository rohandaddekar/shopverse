// The ?redirect= value comes from the URL, so ANYONE can set it. Without a
// check, a phishing link like
//   https://shopverse.com/login?redirect=https://evil.com
// shows our real login page, then sends the user to a fake site right
// after they logged in ("open redirect"). Rule: only paths on OUR origin,
// anything else → "/".
export function getSafeRedirect(value: string | null): string {
  if (!value?.startsWith("/")) return "/";
  try {
    // "//evil.com" and "/\evil.com" start with "/" but browsers read them as
    // ANOTHER host. Resolving against our origin and comparing catches that.
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return "/";
    // "/.//evil.com" IS on our origin, but its cleaned-up path is
    // "//evil.com": another host again for whoever uses the result.
    if (url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
