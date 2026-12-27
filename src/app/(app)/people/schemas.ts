import { z } from "zod";
import { CommissionMode, JobRole } from "@/lib/auth/job-role";
import { normaliseMobile } from "@/lib/domain/mobile";
import { optionalId, optionalText } from "@/lib/form/form-fields";
import { Language } from "@/lib/i18n/dictionary";

export const roleSchema = z.enum(["admin", "staff"]);

// Blank is no number; saved as digits with the country code, like the contacts' mobiles.
const whatsappSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    const mobile = normaliseMobile(value);
    if (!mobile) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a full Malaysian mobile number, like 012-345 6789.",
      });
      return z.NEVER;
    }
    return mobile;
  });

const optionalDate = (message: string) =>
  z
    .union([z.literal(""), z.iso.date(message)])
    .transform((value) => (value === "" ? null : value));

// A checked checkbox posts "on"; an unchecked one posts nothing.
const checkbox = z
  .literal("on")
  .nullable()
  .transform((value) => value === "on");

const personFields = {
  title: optionalText(120),
  joinedOn: optionalDate("Choose the date they joined."),
  reportsTo: optionalId("Choose who they report to."),
  language: Language,
};

const fullNameSchema = z.string().trim().min(1, "Enter their name.").max(100);

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

export const addPersonSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  role: roleSchema,
  // The database default for a new person.
  jobRole: JobRole.default("sales"),
  // Also opens WhatsApp with the invite ready.
  mobile: whatsappSchema,
  ...personFields,
});

export const newLinkSchema = z.object({ userId: z.uuid() });

export const changeRoleSchema = z.object({
  userId: z.uuid(),
  role: roleSchema,
});

// Typed in RM; commas are allowed so "250,000" works. Blank means no target of their own.
const salesTargetSchema = z
  .string()
  .trim()
  .transform((value) => value.replaceAll(",", ""))
  .pipe(
    z
      .string()
      .regex(
        /^(\d{1,12}(\.\d{1,2})?)?$/,
        "Enter the sales target in RM, like 250000 or 250000.50.",
      ),
  )
  .transform((value) => (value === "" ? null : Number(value)));

// Customer visits per month, a whole number. Blank means the company default.
const visitTargetSchema = z
  .string()
  .trim()
  .regex(/^(\d{1,5})?$/, "Enter customer visits per month as a whole number.")
  .transform((value) => (value === "" ? null : Number(value)));

// Missing when the person saving may not set targets; the form then carries no target fields.
const targetYearSchema = z
  .string()
  .regex(/^(\d{4})?$/, "Choose the year for the targets.")
  .transform((value) => (value === "" ? null : Number(value)));

export const personSettingsSchema = z
  .object({
    userId: z.uuid(),
    fullName: fullNameSchema,
    // Missing or blank when it can't be changed (already signed in, or no service key); then it stays.
    email: z
      .union([z.literal(""), emailSchema])
      .transform((value) => (value === "" ? null : value)),
    jobRole: JobRole,
    arrangesStock: checkbox,
    sells: checkbox,
    seesMargin: checkbox,
    takesReports: checkbox,
    commissionMode: CommissionMode,
    targetYear: targetYearSchema,
    salesTarget: salesTargetSchema,
    visitTarget: visitTargetSchema,
    whatsapp: whatsappSchema,
    ...personFields,
    hasLeft: checkbox,
    leftOn: optionalDate("Choose the date they left."),
    leftReason: optionalText(500),
    // Who receives their customers and open projects; blank keeps them where they are.
    handOverTo: optionalId("Choose who receives their work."),
  })
  .refine((person) => !person.hasLeft || person.leftOn !== null, {
    path: ["leftOn"],
    message: "Enter the date they left.",
  })
  // Someone still here has no leaving date or reason, and keeps their work.
  .transform(({ hasLeft, leftOn, leftReason, handOverTo, ...person }) => ({
    ...person,
    active: !hasLeft,
    leftOn: hasLeft ? leftOn : null,
    leftReason: hasLeft ? leftReason : null,
    handOverTo: hasLeft ? handOverTo : null,
  }));
