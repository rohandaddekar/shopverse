import { createAuthMiddleware } from "@shopverse/auth-middleware";

import { env } from "@/config/env.js";

export const { requireAuth, requireRole } = createAuthMiddleware({
  accessTokenSecret: env.JWT_ACCESS_SECRET,
});
