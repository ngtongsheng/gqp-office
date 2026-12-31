"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** A Delete button that asks before it deletes. */
export function ConfirmDeleteButton({
  label = "Delete",
  confirmLabel,
  confirmAriaLabel,
  done,
  action,
  goTo,
  iconOnly,
}: {
  label?: string;
  confirmLabel: string;
  confirmAriaLabel: string;
  /** The message once it is gone. */
  done: string;
  action: () => Promise<{ error: string | null }>;
  /** Where to go afterwards, when this screen would have nothing left to show. */
  goTo?: string;
  /** A bin alone, for tight lists; it still asks first. */
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        toast.error(result.error);
        setAsking(false);
        return;
      }
      toast.success(done);
      if (goTo) router.replace(goTo);
    });
  }

  if (!asking && iconOnly) {
    return (
      <Button
        size="icon-sm"
        variant="ghost"
        className="text-bad"
        aria-label={confirmAriaLabel.replace("Yes, delete", "Delete")}
        title={label}
        onClick={() => setAsking(true)}
      >
        <Trash2 />
      </Button>
    );
  }

  if (!asking) {
    return (
      <Button
        variant="ghost"
        className="text-bad"
        onClick={() => setAsking(true)}
      >
        <Trash2 data-icon="inline-start" />
        {label}
      </Button>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        aria-label={confirmAriaLabel}
        onClick={remove}
      >
        {pending ? "Deleting..." : confirmLabel}
      </Button>
      <Button size="sm" variant="outline" onClick={() => setAsking(false)}>
        Keep
      </Button>
    </span>
  );
}
