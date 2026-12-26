import {
  endpoints,
  type ItemResponse,
  type LoginInput,
  type MobileAuthSession,
  type PublicUser,
} from "@shopverse/shared-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { saveTokens } from "@/lib/secure-storage";

import { authKeys } from "./auth-keys";

// The api-client sends "X-Client: mobile", so the tokens come back in the
// JSON body. Store them and return ONLY the user: the tokens never reach a
// component or the TanStack Query cache.
export async function login(input: LoginInput): Promise<PublicUser> {
  const body = await apiClient.post<ItemResponse<MobileAuthSession>>(
    endpoints.users.login,
    input,
    { skipAuthRefresh: true }, // 401 here = wrong email/password
  );
  const { user, accessToken, refreshToken } = body.data;
  await saveTokens({ accessToken, refreshToken });
  return user;
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: login,
    // The response already IS the current user: no extra GET /me.
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me(), user);
    },
  });
}
