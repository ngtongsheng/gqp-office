"use client";

import { Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const STARTING_ROWS = 3;
const COLUMNS = [
  { name: "personName", label: "Name *", placeholder: "e.g. Joyce Tan" },
  { name: "personTitle", label: "Position", placeholder: "Senior Designer" },
  {
    name: "personMobile",
    label: "Contact (mobile) *",
    placeholder: "012-345 6789",
  },
] as const;
const GRID = "grid grid-cols-[1.5rem_1fr_1fr_1fr_2rem] items-center gap-2";

/** The people at a new company, one row each. Rows left empty are not saved. */
export function NewPeopleRows() {
  const nextKey = useRef(STARTING_ROWS);
  const [keys, setKeys] = useState(() =>
    Array.from({ length: STARTING_ROWS }, (_, index) => index),
  );

  return (
    <div className="flex flex-col gap-2">
      <div className={`${GRID} text-xs font-medium text-muted-foreground`}>
        <span>#</span>
        {COLUMNS.map((column) => (
          <span key={column.name}>{column.label}</span>
        ))}
      </div>
      {keys.map((key, index) => (
        <div key={key} className={GRID}>
          <span className="text-sm">{index + 1}</span>
          {COLUMNS.map((column) => (
            <Input
              key={column.name}
              name={column.name}
              aria-label={`${column.label}, person ${index + 1}`}
              placeholder={column.placeholder}
              type={column.name === "personMobile" ? "tel" : "text"}
            />
          ))}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove person ${index + 1}`}
            onClick={() => setKeys((now) => now.filter((k) => k !== key))}
          >
            <X />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() => {
          const key = nextKey.current++;
          setKeys((now) => [...now, key]);
        }}
      >
        <Plus data-icon="inline-start" />
        Add person
      </Button>
    </div>
  );
}
