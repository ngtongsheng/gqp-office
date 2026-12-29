import { z } from "zod";
import { normaliseMobile } from "@/lib/domain/mobile";
import { companyLocationSchema } from "./company-location";
import { companyFormSchema } from "./schemas";

export type NewPerson = { name: string; mobile: string; title: string };

const person = z.object({
  name: z.string().trim().min(1, "Enter the name.").max(200),
  mobile: z
    .string()
    .transform((value) => normaliseMobile(value))
    .pipe(z.string("Enter a full Malaysian mobile number, like 012-345 6789.")),
  title: z
    .string()
    .trim()
    .max(100)
    .transform((value) => value || null),
});

/**
 * The people keyed in under a new company. Rows left empty are skipped; a problem names
 * its row as the person sees it.
 */
export function parsePeople(rows: readonly NewPerson[]) {
  const people: z.infer<typeof person>[] = [];
  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    if (!(row.name.trim() || row.mobile.trim() || row.title.trim())) continue;
    const parsed = person.safeParse(row);
    const problem = !parsed.success
      ? parsed.error.issues[0]?.message
      : seen.has(parsed.data.mobile)
        ? "This mobile number is already in a row above."
        : undefined;
    if (problem || !parsed.success) {
      return { error: `Person ${index + 1}: ${problem}` } as const;
    }
    seen.add(parsed.data.mobile);
    people.push(parsed.data);
  }
  if (people.length === 0) {
    return { error: "Key in at least one person." } as const;
  }
  return { people } as const;
}

export const newCompanySchema = z.object({
  company: companyFormSchema,
  location: companyLocationSchema,
});
