import {
  endpoints,
  type ItemResponse,
  type LoginInput,
  type PublicUser,
} from "@shopverse/shared-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import { authKeys } from "./auth-keys";

// The server sets the auth cookies (httpOnly) and returns the user.
// We never see or store the tokens: the browser handles them.
export async function login(input: LoginInput): Promise<PublicUser> {
  const body = await apiClient.post<ItemResponse<PublicUser>>(
    endpoints.users.login,
    input,
    { skipAuthRefresh: true }, // 401 here = wrong email/password, NOT an expired token: don't refresh.
  );
  return body.data;
}

// Mutation = a request that CHANGES something (POST/PATCH/DELETE).
// Unlike useQuery it doesn't run on mount; the form calls mutate(input).
export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: login,
    // The response already IS the current user, so write it straight into
    // the `me` cache: the header updates instantly, no extra GET /me.
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me(), user);
    },
  });
}
