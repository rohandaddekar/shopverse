import { z } from "zod";

// One invalid field: { field: "email", message: "Invalid email address" }.
// Nested fields use dots ("address.pincode"); "" means the whole body
// (e.g. it wasn't a JSON object at all).
export const FieldErrorSchema = z.object({
  field: z.string(),
  message: z.string(),
});

// The ONE error shape every service AND the gateway send:
// { error: { code, message, details?, requestId } }
// - code:      machine-readable, for `if (code === "CONFLICT")` in code
// - message:   human-readable, for logs/devs (the UI picks its own wording)
// - details:   only on VALIDATION_ERROR, one entry per invalid field
// - requestId: same id as in the logs, so a user's bug report can be traced
export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(FieldErrorSchema).optional(),
    requestId: z.string(),
  }),
});

export type FieldError = z.infer<typeof FieldErrorSchema>;
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;
