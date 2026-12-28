import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NO_SALESPERSON } from "./schemas";

/** The customer's salesperson and, for a shared account, a second one. */
export function SalespersonFields({
  ownerIds,
  team,
}: {
  ownerIds: string[];
  team: { id: string; name: string }[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {["Salesperson", "Second salesperson"].map((label, index) => (
        <Field key={label}>
          <FieldLabel htmlFor={`salesperson${index}`}>{label}</FieldLabel>
          <Select
            name="salesperson"
            defaultValue={ownerIds[index] ?? NO_SALESPERSON}
          >
            <SelectTrigger id={`salesperson${index}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_SALESPERSON}>None</SelectItem>
              {team.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ))}
    </div>
  );
}
