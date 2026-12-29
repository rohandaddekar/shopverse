import { z } from "zod";

// People type rupees, the API uses paise. "" = no limit. (Same as web.)
const rupees = z
  .string()
  .trim()
  .regex(/^(\d{1,8}(\.\d{1,2})?)?$/, "Enter a price like 499");

export const FiltersFormSchema = z
  .object({ categoryId: z.string(), min: rupees, max: rupees })
  .refine((v) => !v.min || !v.max || Number(v.min) <= Number(v.max), {
    message: "Min cannot be more than max",
    path: ["min"],
  });

export const toPaise = (value: string) =>
  value === "" ? undefined : Math.round(Number(value) * 100);

export const toRupees = (paise?: number) =>
  paise === undefined ? "" : String(paise / 100);
