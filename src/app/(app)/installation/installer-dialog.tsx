"use client";

import { type ReactNode, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  EARLIER_INSTALLER_SKILLS,
  INSTALLER_SKILLS,
} from "@/lib/domain/installer";
import { submitKeepingValues } from "@/lib/form/submit-keeping-values";
import { useT } from "@/lib/i18n/language-context";
import { saveInstaller } from "./installer-actions";
import type { InstallerRow } from "./installer-data";
import { InstallerWorkers } from "./installer-workers";

type InstallerDialogProps = {
  /** The installer to edit; without one the dialog adds a new installer. */
  installer?: InstallerRow;
  /** What opens the dialog: the Add button, or an installer's name. */
  children: ReactNode;
};

/** Adds an installer to the directory, or edits one (demo: sheetInstaller). */
export function InstallerDialog({ installer, children }: InstallerDialogProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function save(formData: FormData) {
    startTransition(async () => {
      const result = await saveInstaller(formData);
      setError(result.error);
      if (!result.error) {
        toast.success(
          installer ? t("Installer saved.") : t("Installer added."),
        );
        setOpen(false);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(null);
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {installer ? t("Edit installer") : t("Add installer")}
          </DialogTitle>
          <DialogDescription>
            {t(
              "Company and the boss's contact first, then the workers. The company name is what shows in the job and PO lists.",
            )}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submitKeepingValues(save)}>
          <input type="hidden" name="installerId" value={installer?.id ?? ""} />
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="installerName">
                {t("Company / team name *")}
              </FieldLabel>
              <Input
                id="installerName"
                name="name"
                defaultValue={installer?.name}
                placeholder={t("e.g. KV Flooring")}
                maxLength={100}
                required
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="installerBoss">
                  {t("Boss name")}
                </FieldLabel>
                <Input
                  id="installerBoss"
                  name="bossName"
                  defaultValue={installer?.bossName}
                  placeholder={t("e.g. Chua")}
                  maxLength={100}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="installerPhone">
                  {t("Boss contact *")}
                </FieldLabel>
                <Input
                  id="installerPhone"
                  name="phone"
                  type="tel"
                  className="font-mono"
                  defaultValue={installer?.phone}
                  placeholder="012-345 6789"
                  maxLength={30}
                  required
                />
              </Field>
              {installer?.company && (
                <Field>
                  <FieldLabel htmlFor="installerCompany">
                    {t("Company")}
                  </FieldLabel>
                  <Input
                    id="installerCompany"
                    name="company"
                    defaultValue={installer.company}
                    maxLength={100}
                  />
                </Field>
              )}
              {installer?.phone2 && (
                <Field>
                  <FieldLabel htmlFor="installerPhone2">
                    {t("Phone 2")}
                  </FieldLabel>
                  <Input
                    id="installerPhone2"
                    name="phone2"
                    type="tel"
                    className="font-mono"
                    defaultValue={installer.phone2}
                    maxLength={30}
                  />
                </Field>
              )}
            </div>
            <InstallerWorkers workers={installer?.workers ?? []} />
            <FieldSet>
              <FieldLegend variant="label">{t("Skills")}</FieldLegend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {[
                  ...INSTALLER_SKILLS,
                  ...EARLIER_INSTALLER_SKILLS.filter((skill) =>
                    installer?.skills.includes(skill),
                  ),
                ].map((skill) => (
                  <Field
                    key={skill}
                    orientation="horizontal"
                    className="w-auto"
                  >
                    <Checkbox
                      id={`skill-${skill}`}
                      name="skills"
                      value={skill}
                      defaultChecked={installer?.skills.includes(skill)}
                    />
                    <FieldLabel
                      htmlFor={`skill-${skill}`}
                      className="font-normal"
                    >
                      {skill}
                    </FieldLabel>
                  </Field>
                ))}
              </div>
            </FieldSet>
            <Field>
              <FieldLabel htmlFor="installerDescription">
                {t("What they can do")}
              </FieldLabel>
              <Textarea
                id="installerDescription"
                name="description"
                rows={3}
                defaultValue={installer?.description}
                placeholder={t(
                  "e.g. Carpet tile and vinyl for offices, can do night shift, own team of 6, good with stair nosing. Not for timber.",
                )}
                maxLength={500}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="installerArea">
                  {t("Area covered")}
                </FieldLabel>
                <Input
                  id="installerArea"
                  name="area"
                  defaultValue={installer?.area}
                  placeholder={t("e.g. Klang Valley, Penang")}
                  maxLength={100}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="installerTeamSize">
                  {t("Team size")}
                </FieldLabel>
                <Input
                  id="installerTeamSize"
                  name="teamSize"
                  type="number"
                  min={1}
                  max={500}
                  defaultValue={installer?.teamSize ?? ""}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="installerNotes">{t("Notes")}</FieldLabel>
              <Textarea
                id="installerNotes"
                name="notes"
                rows={3}
                defaultValue={installer?.notes}
                placeholder={t("Rate, availability, anything else")}
                maxLength={500}
              />
            </Field>
            {installer && (
              <Field orientation="horizontal">
                <Checkbox
                  id="installerActive"
                  name="active"
                  defaultChecked={installer.active}
                />
                <FieldLabel htmlFor="installerActive" className="font-normal">
                  {t("Active (shows in installer lists)")}
                </FieldLabel>
              </Field>
            )}
            {!installer && (
              <FieldDescription>
                {t(
                  "An installer is never deleted. One who stops working with GQ is made inactive instead.",
                )}
              </FieldDescription>
            )}
            {error && <FieldError>{error}</FieldError>}
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  {t("Cancel")}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={pending}>
                {pending
                  ? t("Saving...")
                  : installer
                    ? t("Save")
                    : t("Add installer")}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
