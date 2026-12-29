import { z } from "zod";
import { optionalText } from "@/lib/form/form-fields";

export const MALAYSIAN_STATES = [
  "Johor",
  "Kedah",
  "Kelantan",
  "Kuala Lumpur",
  "Labuan",
  "Melaka",
  "Negeri Sembilan",
  "Pahang",
  "Penang",
  "Perak",
  "Perlis",
  "Putrajaya",
  "Sabah",
  "Sarawak",
  "Selangor",
  "Terengganu",
] as const;

/** How two salespeople on one company share it. Recorded only; commission is set on the MOF. */
export const SHARE_MODES = [
  { value: "product", label: "Split by product (wall / floor)" },
  { value: "project", label: "By project registration" },
  { value: "both", label: "Shared – both on everything" },
] as const;

export const companyLocationSchema = z.object({
  postcode: z
    .string()
    .trim()
    .regex(/^(\d{5})?$/, "A postcode has 5 digits.")
    .transform((value) => value || null),
  city: optionalText(100, "Keep the city under 100 characters."),
  state: z
    .union([z.literal(""), z.enum(MALAYSIAN_STATES)])
    .transform((value) => value || null),
  shareMode: z
    .union([z.literal(""), z.enum(["product", "project", "both"])])
    .transform((value) => value || null),
});
