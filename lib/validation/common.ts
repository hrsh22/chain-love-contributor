import { z } from "zod";

export const slugSchema = z
  .string({ required_error: "Slug is required." })
  .trim()
  .min(3, "Slug must contain at least 3 characters.")
  .max(120, "Slug is too long.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use lowercase kebab-case (letters, numbers, hyphens).",
  );

export const requiredText = z
  .string({ required_error: "Required field." })
  .trim()
  .min(1, "Required field.");

export const optionalText = z
  .string()
  .trim()
  .transform((value) => value || "")
  .optional()
  .default("");

export const optionalTextNullable = z
  .string()
  .trim()
  .transform((value) => value || "")
  .nullable()
  .default("");

export const booleanFlag = z.boolean().default(false);

export const optionalBooleanOverride = z
  .union([z.boolean(), z.null()])
  .optional()
  .default(null);

export const stringList = z
  .array(z.string().trim().min(1))
  .transform((values) => values.map((value) => value.trim()))
  .default([]);

export const stringListOverride = z
  .union([
    z
      .array(z.string().trim().min(1))
      .transform((values) => values.map((value) => value.trim())),
    z.null(),
  ])
  .optional()
  .default(null);

export const actionButtonSchema = z.object({
  label: z
    .string({ required_error: "Label is required." })
    .trim()
    .min(1, "Label is required."),
  url: z
    .string({ required_error: "URL is required." })
    .trim()
    .url("Enter a valid URL."),
});

export const actionButtonsList = z.array(actionButtonSchema).max(2).default([]);

export type ActionButton = z.infer<typeof actionButtonSchema>;

