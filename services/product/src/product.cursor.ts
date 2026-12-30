import { ValidationError } from "@shopverse/errors";
import { ObjectIdSchema } from "@shopverse/shared-types";
import { z } from "zod";

// A bookmark in the product list: the last product the client has seen.
// Same two fields as the list's sort (createdAt, then _id as the tiebreaker).
const ProductCursorSchema = z.object({
  createdAt: z.iso.datetime(),
  id: ObjectIdSchema,
});

export type ProductCursor = z.infer<typeof ProductCursorSchema>;

// Bookmark → one URL-safe string. Clients only send it back, they never look
// inside, so we can change what it contains later. Encoded, NOT encrypted:
// anyone can decode it, so never put a secret in it.
export function encodeProductCursor({ createdAt, id }: ProductCursor): string {
  return Buffer.from(JSON.stringify({ createdAt, id })).toString("base64url");
}

// The cursor comes from the URL, so it is untrusted input like any other.
export function decodeProductCursor(value: string): ProductCursor {
  try {
    const json = Buffer.from(value, "base64url").toString("utf8");
    return ProductCursorSchema.parse(JSON.parse(json));
  } catch {
    // Not JSON, or JSON with the wrong fields: the same 400 for the client.
    throw new ValidationError("Invalid query parameters", [
      { field: "cursor", message: "Must be a valid cursor" },
    ]);
  }
}
