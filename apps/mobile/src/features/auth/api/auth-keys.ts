// Query key factory for auth. Only one cached thing for now: the current
// user. Hierarchical like productKeys, so `authKeys.all` can reset
// everything auth-related at once later.
//   authKeys.all  → ["auth"]
//   authKeys.me() → ["auth", "me"]
export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
};
