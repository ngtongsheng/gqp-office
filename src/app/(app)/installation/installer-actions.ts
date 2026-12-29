"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canEditInstallers } from "@/lib/auth/job-role";
import { requirePage } from "@/lib/auth/require-page";
import {
  EARLIER_INSTALLER_SKILLS,
  INSTALLER_SKILLS,
} from "@/lib/domain/installer";
import { optionalText, textField } from "@/lib/form/form-fields";
import { createClient } from "@/lib/supabase/server";

export type InstallerResult = { error: string | null };

const NOT_EDITOR =
  "Only the MD, Sales Director, site supervisors, Purchasing and whoever arranges stock can change installers.";
const NOT_FOUND = "Could not find that installer. Reload the page.";
const TRY_AGAIN = "Could not save the installer. Try again.";

const installerForm = z.object({
  installerId: z
    .union([z.literal(""), z.uuid({ error: NOT_FOUND })])
    .transform((value) => (value === "" ? null : value)),
  // The database keeps names single-spaced; two spellings that differ only in spacing are one person.
  name: z
    .string()
    .transform((value) => value.trim().replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(1, "Key in the company or team name.")
        .max(100, "Keep the name under 100 characters."),
    ),
  // Earlier details, only on the form of an installer who has them; absent means unchanged.
  company: optionalText(
    100,
    "Keep the company under 100 characters.",
  ).optional(),
  phone2: optionalText(30, "Keep phone 2 under 30 characters.").optional(),
  bossName: optionalText(100, "Keep the boss name under 100 characters."),
  phone: optionalText(30, "Keep the phone number under 30 characters.").refine(
    (value) => value !== null,
    "Key in the boss contact.",
  ),
  workers: z.preprocess(
    // Rows left empty are not workers.
    (rows) =>
      Array.isArray(rows)
        ? rows.filter((row) => row.name?.trim() || row.mobile?.trim())
        : rows,
    z
      .array(
        z.object({
          name: z
            .string()
            .trim()
            .max(100, "Keep each worker's name under 100 characters."),
          mobile: z
            .string()
            .trim()
            .max(30, "Keep each mobile number under 30 characters."),
        }),
      )
      .max(50, "Keep to 50 workers."),
  ),
  teamSize: z
    .string()
    .trim()
    .regex(/^\d{0,3}$/, "Key in the team size as a number.")
    .transform((value) => (value === "" ? null : Number(value)))
    .refine(
      (value) => value === null || (value >= 1 && value <= 500),
      "Team size is from 1 to 500.",
    ),
  skills: z.array(
    z.enum(
      [...INSTALLER_SKILLS, ...EARLIER_INSTALLER_SKILLS],
      "Choose skills from the list.",
    ),
  ),
  description: optionalText(500, "Keep what they can do under 500 characters."),
  area: optionalText(100, "Keep the area under 100 characters."),
  notes: optionalText(500, "Keep the notes under 500 characters."),
  // Only the edit form has the tick; a new installer starts active.
  active: z.boolean(),
});

/** Adds an installer to the directory, or saves changes to one (`installerId`). Never deletes: stopping work is Active off. */
export async function saveInstaller(
  formData: FormData,
): Promise<InstallerResult> {
  const me = await requirePage("inst");
  if (!canEditInstallers(me)) return { error: NOT_EDITOR };

  const mobiles = formData.getAll("workerMobile");
  const earlier = (key: string) =>
    formData.has(key) ? textField(formData, key) : undefined;
  const parsed = installerForm.safeParse({
    installerId: textField(formData, "installerId"),
    name: textField(formData, "name"),
    company: earlier("company"),
    phone2: earlier("phone2"),
    bossName: textField(formData, "bossName"),
    phone: textField(formData, "phone"),
    workers: formData
      .getAll("workerName")
      .map((name, row) => ({ name, mobile: mobiles[row] })),
    teamSize: textField(formData, "teamSize"),
    skills: formData.getAll("skills"),
    description: textField(formData, "description"),
    area: textField(formData, "area"),
    notes: textField(formData, "notes"),
    active:
      formData.get("installerId") === "" || formData.get("active") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  }
  const { installerId, ...installer } = parsed.data;

  const values = {
    name: installer.name,
    company: installer.company,
    phone: installer.phone,
    phone2: installer.phone2,
    boss_name: installer.bossName,
    workers: installer.workers,
    team_size: installer.teamSize,
    skills: installer.skills,
    description: installer.description,
    area: installer.area,
    notes: installer.notes,
    active: installer.active,
  };

  const supabase = await createClient();
  const result = installerId
    ? await supabase
        .from("installers")
        .update(values)
        .eq("id", installerId)
        .select("id")
    : await supabase.from("installers").insert(values);
  if (result.error) {
    if (result.error.code === "23505") {
      return { error: `${installer.name} is already in the list.` };
    }
    if (result.error.code === "42501") return { error: NOT_EDITOR };
    console.error("Could not save the installer", result.error);
    return { error: TRY_AGAIN };
  }
  if (installerId && result.data?.length === 0) return { error: NOT_FOUND };

  revalidatePath("/installation");
  return { error: null };
}
