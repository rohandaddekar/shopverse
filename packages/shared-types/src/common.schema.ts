import { z } from "zod";

// 24-char hex string = MongoDB ObjectId.
export const ObjectIdSchema = z
  .string()
  .regex(/^[a-f0-9]{24}$/i, "Must be a valid id");

// URL params for routes like /:id
export const IdParamsSchema = z.object({
  id: ObjectIdSchema,
});

// ?page=&limit= (query values arrive as strings, so coerce to numbers)
export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type IdParams = z.infer<typeof IdParamsSchema>;
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

// Every list endpoint returns this shape.
export type Paginated<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number };
};

// A list read with ?cursor=: no page number and no total (counting is slow).
// nextCursor = send it back as ?cursor= for the next items, null = the end.
export type CursorPaginated<T> = {
  data: T[];
  meta: { limit: number; nextCursor: string | null };
};

// Every single-item endpoint returns this shape: { data: {...} }.
export type ItemResponse<T> = { data: T };
