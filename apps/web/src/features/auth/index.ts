// Public API of the auth feature. Code outside this folder imports
// from "@/features/auth" only, never from its internal files.
export { authKeys } from "./api/auth-keys";
export { meQueryOptions, useMe } from "./api/get-me";
export { useLogin } from "./api/login";
export { useRegister } from "./api/register";
export { useLogout } from "./api/logout";
export { handleSessionExpired } from "./api/session";

export { UserMenu } from "./components/user-menu";

export { LoginForm } from "./components/login-form";
export { RegisterForm } from "./components/register-form";

export { GuestRoute } from "./components/guest-route";
