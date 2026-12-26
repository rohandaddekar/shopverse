import {
  endpoints,
  type ItemResponse,
  type PublicUser,
} from "@shopverse/shared-types";
import { queryOptions, useQuery } from "@tanstack/react-query";

import { ApiError, apiClient } from "@/lib/api-client";
import { getTokens } from "@/lib/secure-storage";

import { authKeys } from "./auth-keys";

// "Who am I?" Being logged out is a NORMAL state, not an error: → null.
export async function getMe(signal?: AbortSignal): Promise<PublicUser | null> {
  // Different from web: we CAN see our own tokens here. No tokens = logged
  // out for sure, so skip the request. (Web's cookies are httpOnly, so it
  // always has to ask the server.)
  if ((await getTokens()) === null) return null;

  try {
    const body = await apiClient.get<ItemResponse<PublicUser>>(
      endpoints.users.me,
      { signal },
    );
    return body.data;
  } catch (error) {
    // An expired access token never reaches here: the api-client refreshes
    // and retries. A 401 here = the refresh failed too → logged out.
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function meQueryOptions() {
  return queryOptions({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => getMe(signal),
    // Only our own login/register/logout change the user, and they write
    // the new value into this cache themselves.
    staleTime: Infinity,
  });
}

// data: undefined = still loading, null = logged out, PublicUser = logged in.
export function useMe() {
  return useQuery(meQueryOptions());
}
