import { endpoints } from "@shopverse/shared-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import { clearSession } from "./session";

// The server deletes the refresh token and clears both cookies (204).
// We can't clear httpOnly cookies from JavaScript, so logout MUST be a
// request to the server.
export async function logout(): Promise<void> {
  await apiClient.post<void>(endpoints.users.logout);
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSuccess: () => clearSession(queryClient),
  });
}
