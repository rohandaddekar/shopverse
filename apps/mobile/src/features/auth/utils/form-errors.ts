import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { ApiError } from "@/lib/api-client";

// Puts the server's VALIDATION_ERROR details under the matching inputs.
//   details: [{ field: "email", message: "Invalid email address" }]
//   → the email input shows "Invalid email address".
// A field the form doesn't have ("" = whole body, or a field we don't render)
// becomes a form-level error instead, so no message is ever lost.
// Returns true if the error had details (= it was handled here).
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  formFields: readonly Path<T>[],
): boolean {
  if (!(error instanceof ApiError) || !error.details?.length) return false;

  // There is only ONE "root.server" slot: setting it twice would keep only
  // the last message. So collect the leftovers and set it once.
  const formLevel: string[] = [];
  for (const { field, message } of error.details) {
    const formField = formFields.find((name) => name === field);
    if (formField) {
      setError(formField, { type: "server", message });
    } else {
      formLevel.push(message);
    }
  }
  if (formLevel.length > 0) {
    setError("root.server", { type: "server", message: formLevel.join(" ") });
  }
  return true;
}

// Form-level message for errors that don't belong to one field.
// The server's `message` is for developers; the UI picks its own wording.
// The requestId lets a user's bug report be found in the logs.
export function getFormErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 0) {
    return "Can't reach the server. Check your connection and try again.";
  }

  // No ref here: the limit did its job, there is nothing to look up in the logs.
  if (error instanceof ApiError && error.status === 429) {
    const seconds = error.retryAfterSeconds;
    const wait = seconds
      ? `${seconds} ${seconds === 1 ? "second" : "seconds"}`
      : "a minute";
    return `Too many attempts. Please try again in ${wait}.`;
  }

  const ref =
    error instanceof ApiError && error.requestId
      ? ` (ref: ${error.requestId})`
      : "";
  return `Something went wrong. Please try again.${ref}`;
}
