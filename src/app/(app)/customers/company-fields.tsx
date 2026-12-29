"use client";

import { type ReactNode, useState } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MALAYSIAN_STATES, SHARE_MODES } from "./company-location";

/** Stands for "not chosen": a select item cannot have an empty value. */
const NONE = "none";

/** A select that posts "" until something is chosen. */
export function OptionalSelect({
  id,
  name,
  label,
  defaultValue,
  placeholder,
  children,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue?: string | null;
  placeholder: string;
  children: ReactNode;
}) {
  const [value, setValue] = useState(defaultValue || NONE);
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input type="hidden" name={name} value={value === NONE ? "" : value} />
      <Select value={value} onValueChange={setValue}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>{placeholder}</SelectItem>
          {children}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function LocationFields({
  location,
}: {
  location?: { postcode: string; city: string; state: string };
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="postcode">Postcode</FieldLabel>
          <Input
            id="postcode"
            name="postcode"
            inputMode="numeric"
            maxLength={5}
            placeholder="50450"
            defaultValue={location?.postcode}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="city">City / area</FieldLabel>
          <Input
            id="city"
            name="city"
            maxLength={100}
            placeholder="e.g. Petaling Jaya, Johor Bahru"
            defaultValue={location?.city}
          />
        </Field>
      </div>
      <OptionalSelect
        id="state"
        name="state"
        label="State"
        placeholder="— choose —"
        defaultValue={location?.state}
      >
        {MALAYSIAN_STATES.map((state) => (
          <SelectItem key={state} value={state}>
            {state}
          </SelectItem>
        ))}
      </OptionalSelect>
    </>
  );
}

export function ShareModeField({ shareMode }: { shareMode?: string }) {
  return (
    <OptionalSelect
      id="shareMode"
      name="shareMode"
      label="How the 2 salespeople share"
      placeholder="— choose —"
      defaultValue={shareMode}
    >
      {SHARE_MODES.map((mode) => (
        <SelectItem key={mode.value} value={mode.value}>
          {mode.label}
        </SelectItem>
      ))}
    </OptionalSelect>
  );
}
