import {
  endpoints,
  type ItemResponse,
  type PublicUser,
  type RegisterInput,
} from "@shopverse/shared-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import { authKeys } from "./auth-keys";

// Register also logs the user in: the server sets the auth cookies
// and returns the new user (201).
export async function register(input: RegisterInput): Promise<PublicUser> {
  const body = await apiClient.post<ItemResponse<PublicUser>>(
    endpoints.users.register,
    input,
    { skipAuthRefresh: true }, // nobody is logged in yet: a refresh can't help here
  );
  return body.data;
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
