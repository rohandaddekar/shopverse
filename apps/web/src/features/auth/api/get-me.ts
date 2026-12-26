import {
  endpoints,
  type ItemResponse,
  type PublicUser,
} from "@shopverse/shared-types";
import { queryOptions, useQuery } from "@tanstack/react-query";

import { ApiError, apiClient } from "@/lib/api-client";

import { authKeys } from "./auth-keys";

// "Who am I?" The auth cookies are httpOnly, so JavaScript can't read them
// to find out if we're logged in. We ask the server instead.
//
// Being logged out is a NORMAL state, not an error: 401 → null.
// So components check `user === null`, not `isError`, and real errors
// (500, network) still show up as errors.
export async function getMe(signal?: AbortSignal): Promise<PublicUser | null> {
  try {
    const body = await apiClient.get<ItemResponse<PublicUser>>(
      endpoints.users.me,
      { signal },
    );
    return body.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function meQueryOptions() {
  return queryOptions({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => getMe(signal),
    // The user only changes when WE log in/out/register, and those
    // mutations write the new value into this cache themselves.
    // So never refetch it just because it got "old".
    // (Token expiry is handled by the 401 → refresh flow in 9h.)
    staleTime: Infinity,
  });
}

// data: undefined = still loading, null = logged out, PublicUser = logged in.
export function useMe() {
  return useQuery(meQueryOptions());
}
