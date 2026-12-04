import { z } from "zod";

import { isRealUtcIsoDate } from "@/lib/format/date";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const UPC_RE = /^\d{12}$/;
const MAX_TEXT = 255;

const optionalText = z
  .string()
  .trim()
  .max(MAX_TEXT, `Máximo ${MAX_TEXT} caracteres.`)
  .optional();

const utcIsoDate = z
  .string()
  .regex(ISO_DATE_RE, "Debe tener el formato YYYY-MM-DDTHH:mm:ssZ.")
  .refine(isRealUtcIsoDate, "Debe ser una fecha válida.");

export const productFormSchema = z.object({
  upcCode: z
    .string()
    .trim()
    .regex(UPC_RE, "El UPC debe tener exactamente 12 dígitos."),
  upcDescription: optionalText,
  categoryCode: z.string().trim().min(1, "Selecciona una categoría."),
  subCategoryCode: z.string().trim().min(1, "Selecciona una subcategoría."),
  dateAdded: utcIsoDate,
  addedBy: optionalText,
  updatedDate: utcIsoDate,
  modifiedBy: optionalText,
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
