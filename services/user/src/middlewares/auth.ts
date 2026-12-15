import { createAuthMiddleware } from "@shopverse/auth-middleware";

import { env } from "@/config/env.js";

// One instance per service, configured with this service's validated secret.
export const { requireAuth, requireRole } = createAuthMiddleware({
  accessTokenSecret: env.JWT_ACCESS_SECRET,
});
