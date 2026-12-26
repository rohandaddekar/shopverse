import { endpoints, type RefreshTokenBody } from "@shopverse/shared-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { clearTokens, getTokens } from "@/lib/secure-storage";

import { clearSession } from "./session";

// Two parts: the server revokes the refresh token, and the app deletes its
// own copy. `finally`: the phone's copy goes away even when the server can't
// be reached. (Web can't do that: only the server can clear httpOnly cookies.)
export async function logout(): Promise<void> {
  const tokens = await getTokens();
  try {
    if (tokens) {
      const body: RefreshTokenBody = { refreshToken: tokens.refreshToken };
      // No refresh here: it would rotate the very token we're revoking.
      await apiClient.post<void>(endpoints.users.logout, body, {
        skipAuthRefresh: true,
      });
    }
  } finally {
    await clearTokens();
  }
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    // onSettled = success OR error: this phone is logged out either way.
    onSettled: () => clearSession(queryClient),
  });
}
