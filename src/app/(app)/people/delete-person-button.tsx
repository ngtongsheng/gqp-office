"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deletePerson } from "./delete-person-actions";

/** Delete on a person's row, for someone who has never signed in. Asks before it deletes. */
export function DeletePersonButton({
  userId,
  name,
}: {
  userId: string;
  name: string | null;
}) {
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await deletePerson(userId);
      if (result.error) toast.error(result.error);
      else toast.success("Person deleted.");
      setAsking(false);
    });
  }

  if (!asking) {
    return (
      <Button
        size="sm"
        variant="ghost"
        className="text-bad"
        onClick={() => setAsking(true)}
      >
        <Trash2 data-icon="inline-start" />
        Delete
      </Button>
    );
  }

  return (
    <span className="flex items-center gap-2">
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        aria-label={`Yes, delete ${name ?? "this person"}`}
        onClick={remove}
      >
        {pending ? "Deleting..." : "Yes, delete"}
      </Button>
      <Button size="sm" variant="outline" onClick={() => setAsking(false)}>
        Keep
      </Button>
    </span>
  );
}
