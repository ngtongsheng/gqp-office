"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { useT } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";
import { setPaymentChecked } from "./actions";

/** Payment checked before this delivery, ticked per DO. Red until it is. */
export function PaymentCheck({
  jobId,
  name,
  checked,
  canTick,
}: {
  jobId: string;
  /** The DO this is for, for screen readers. */
  name: string;
  checked: boolean;
  canTick: boolean;
}) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  return (
    <span className="flex justify-center">
      <Checkbox
        aria-label={`${t("Payment checked")}: ${name}`}
        className={cn(!checked && "border-bad")}
        checked={checked}
        disabled={!canTick || pending}
        onCheckedChange={(value) =>
          startTransition(async () => {
            const result = await setPaymentChecked(jobId, value === true);
            if (result.error) toast.error(result.error);
          })
        }
      />
    </span>
  );
}
