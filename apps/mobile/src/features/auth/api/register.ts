import {
  endpoints,
  type ItemResponse,
  type MobileAuthSession,
  type PublicUser,
  type RegisterInput,
} from "@shopverse/shared-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { saveTokens } from "@/lib/secure-storage";

import { authKeys } from "./auth-keys";

// Register also logs the user in, so it returns tokens too (see login.ts).
export async function register(input: RegisterInput): Promise<PublicUser> {
  const body = await apiClient.post<ItemResponse<MobileAuthSession>>(
    endpoints.users.register,
    input,
    { skipAuthRefresh: true }, // nobody is logged in yet
  );
  const { user, accessToken, refreshToken } = body.data;
  await saveTokens({ accessToken, refreshToken });
  return user;
}

export function useRegister() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: register,
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me(), user);
    },
  });
}
