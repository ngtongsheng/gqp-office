import { OptionalSelect } from "@/app/(app)/mofs/mof-form-fields";
import { Field, FieldLabel } from "@/components/ui/field";
import { canReportTo, type JobRole, JobRoleLabel } from "@/lib/auth/job-role";

export type ReportingLead = { id: string; name: string; jobRole: JobRole };

/** "Reports to", offering the directors and Purchasing, the MD included. */
export function ReportsToField({
  jobRole,
  leads,
  defaultValue,
}: {
  jobRole: JobRole;
  leads: ReportingLead[];
  defaultValue: string;
}) {
  const options = leads
    .filter((lead) => canReportTo(lead.jobRole))
    .map((lead) => ({
      id: lead.id,
      name: `${lead.name} · ${JobRoleLabel[lead.jobRole]}`,
    }));
  return (
    <Field>
      <FieldLabel htmlFor="reportsTo">Reports to</FieldLabel>
      <OptionalSelect
        // A new job role starts the choice again, so a lead no longer offered is not posted.
        key={jobRole}
        id="reportsTo"
        name="reportsTo"
        defaultValue={
          options.some((option) => option.id === defaultValue)
            ? defaultValue
            : ""
        }
        options={options}
        noneLabel="No one"
      />
    </Field>
  );
}
