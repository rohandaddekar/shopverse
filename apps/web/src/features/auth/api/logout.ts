import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import { authKeys } from "./auth-keys";

// The server deletes the refresh token and clears both cookies (204).
// We can't clear httpOnly cookies from JavaScript, so logout MUST be a
// request to the server.
export async function logout(): Promise<void> {
  await apiClient.post<void>("/users/logout");
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      // 1. We know the answer to "who am I?" now: nobody. No GET /me needed.
      queryClient.setQueryData(authKeys.me(), null);
      // 2. Forget everything else that was loaded while logged in. Later
      //    there will be user-specific data (cart, orders) the next person on
      //    this browser must not see. resetQueries (not clear()) also tells
      //    the components on screen: inactive queries are emptied, visible
      //    ones (e.g. the product list) refetch as "logged out".
      void queryClient.resetQueries({
        predicate: (query) => query.queryKey[0] !== authKeys.all[0],
      });
    },
  });
}
