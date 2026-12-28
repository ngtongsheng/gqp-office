"use client";

import { MapPin } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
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
import { useT } from "@/lib/i18n/language-context";
import { saveDeliveryDetails } from "./actions";
import type { DeliveryDetails } from "./do-editing-data";

/** The addresses and contacts a DO prints, filled in while preparing it. */
export function DeliveryDetailsDialog({
  jobId,
  details,
  team,
}: {
  jobId: string;
  details: DeliveryDetails;
  team: { id: string; name: string }[];
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(formData: FormData) {
    startTransition(async () => {
      const result = await saveDeliveryDetails(formData);
      setError(result.error);
      if (!result.error) {
        toast.success(t("Delivery details saved."));
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <MapPin data-icon="inline-start" />
          {t("Delivery details")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Delivery details")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submitKeepingValues(save)}>
          <input type="hidden" name="jobId" value={jobId} />
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="billAddress">
                {t("Bill to address")}
              </FieldLabel>
              <Textarea
                id="billAddress"
                name="billAddress"
                defaultValue={details.billAddress}
                disabled={!details.hasCompany}
                maxLength={500}
              />
              {!details.hasCompany && (
                <p className="text-sm text-warn">
                  {t(
                    "This MOF is not linked to a customer, so there is nowhere to save an address.",
                  )}
                </p>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="siteContactName">
                {t("Site contact")}
              </FieldLabel>
              <Input
                id="siteContactName"
                name="siteContactName"
                defaultValue={details.siteContactName}
                maxLength={200}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="siteContactMobile">
                {t("Site contact phone")}
              </FieldLabel>
              <Input
                id="siteContactMobile"
                name="siteContactMobile"
                inputMode="tel"
                defaultValue={details.siteContactMobile}
                maxLength={50}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="officePicId">{t("Office PIC")}</FieldLabel>
              <Select name="officePicId" defaultValue={details.officePicId}>
                <SelectTrigger id="officePicId">
                  <SelectValue placeholder="–" />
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
              <FieldLabel htmlFor="clientPoNo">{t("Client PO no.")}</FieldLabel>
              <Input
                id="clientPoNo"
                name="clientPoNo"
                defaultValue={details.clientPoNo}
                maxLength={100}
              />
            </Field>
            {error && <FieldError>{error}</FieldError>}
            <Button type="submit" disabled={pending}>
              {pending ? t("Saving...") : t("Save")}
            </Button>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
