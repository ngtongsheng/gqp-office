"use client";

import { Building2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { submitKeepingValues } from "@/lib/form/submit-keeping-values";
import type { DuplicateContact } from "./actions";
import { addCompany } from "./add-company-action";
import { LocationFields, ShareModeField } from "./company-fields";
import { DuplicateNotice } from "./contact-form";
import { NewPeopleRows } from "./new-people-rows";
import {
  AccountType,
  AccountTypeLabel,
  CompanyType,
  CompanyTypeLabel,
  NO_SALESPERSON,
  RatingLabel,
} from "./schemas";

type AddCompanyProps = {
  team: { id: string; name: string }[];
  me: { id: string; name: string };
  /** The MD and Sales Director choose the account type and salespeople. */
  chooses: boolean;
  canRequestOwnership: boolean;
  /** Commission rate per account type, shown beside its name. */
  ratePct: Record<AccountType, number>;
};

export function AddCompanyDialog(props: AddCompanyProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Building2 data-icon="inline-start" />
          Add company
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add company</DialogTitle>
          <DialogDescription>
            Key in the company once, then everyone you know there. Each person's
            mobile number decides ownership.
          </DialogDescription>
        </DialogHeader>
        <AddCompanyForm {...props} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddCompanyForm({
  team,
  me,
  chooses,
  canRequestOwnership,
  ratePct,
  onSaved,
}: AddCompanyProps & { onSaved: () => void }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateContact | null>(null);
  const [accountType, setAccountType] = useState<AccountType>("own");
  const [second, setSecond] = useState(NO_SALESPERSON);

  function save(formData: FormData) {
    startTransition(async () => {
      const result = await addCompany(formData);
      setError(result.error);
      setDuplicate(result.duplicate);
      if (!result.error && !result.duplicate) {
        toast.success("Company added.");
        onSaved();
      }
    });
  }

  return (
    <form onSubmit={submitKeepingValues(save)}>
      <FieldGroup>
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          1 · Company
        </h3>
        <Field>
          <FieldLabel htmlFor="name">Company name *</FieldLabel>
          <Input
            id="name"
            name="name"
            placeholder="e.g. ABC Design Sdn Bhd"
            maxLength={200}
            required
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="companyType">Company type</FieldLabel>
            <Select name="companyType" defaultValue="designer">
              <SelectTrigger id="companyType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CompanyType.options.map((type) => (
                  <SelectItem key={type} value={type}>
                    {CompanyTypeLabel[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="rating">Company rating</FieldLabel>
            <Select name="rating" defaultValue="3">
              <SelectTrigger id="rating">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(RatingLabel).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="address">Address</FieldLabel>
          <Textarea
            id="address"
            name="address"
            maxLength={500}
            placeholder="e.g. B-12-3, Menara ABC, Jalan Ampang"
          />
        </Field>
        <LocationFields />
        {chooses ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="accountType">Account type</FieldLabel>
                <Select
                  name="accountType"
                  value={accountType}
                  onValueChange={(value) =>
                    setAccountType(AccountType.parse(value))
                  }
                >
                  <SelectTrigger id="accountType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AccountType.options.map((type) => (
                      <SelectItem key={type} value={type}>
                        {AccountTypeLabel[type]} · {ratePct[type]}%
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="passedBy">Passed down by</FieldLabel>
                <Select name="passedBy" disabled={accountType !== "pass_down"}>
                  <SelectTrigger id="passedBy">
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    {team.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="salesperson1">Salesperson 1 *</FieldLabel>
                <Select name="salesperson">
                  <SelectTrigger id="salesperson1">
                    <SelectValue placeholder="Choose who" />
                  </SelectTrigger>
                  <SelectContent>
                    {team.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="salesperson2">
                  Salesperson 2 (shared)
                </FieldLabel>
                <Select
                  name="salesperson"
                  value={second}
                  onValueChange={setSecond}
                >
                  <SelectTrigger id="salesperson2">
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
            </div>
            <FieldDescription>
              Up to 2 salespeople per account. Only they can add people at this
              company.
            </FieldDescription>
            {second !== NO_SALESPERSON && <ShareModeField />}
          </>
        ) : (
          <FieldDescription>
            Saved under {me.name} as an own-effort account.
          </FieldDescription>
        )}
        <Field>
          <FieldLabel htmlFor="notes">Notes</FieldLabel>
          <Textarea id="notes" name="notes" maxLength={2000} />
        </Field>
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          2 · People
        </h3>
        <NewPeopleRows />
        {duplicate && (
          <DuplicateNotice
            duplicate={duplicate}
            canRequestOwnership={canRequestOwnership}
          />
        )}
        {error && <FieldError>{error}</FieldError>}
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save company"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
