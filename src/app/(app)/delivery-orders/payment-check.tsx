"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { setPaymentChecked } from "./actions";

/** "Payment status checked before delivery", ticked per MOF from its delivery line. */
export function PaymentCheck({
  mofId,
  mofNo,
  checked,
  canTick,
}: {
  mofId: string;
  mofNo: string;
  checked: boolean;
  canTick: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Checkbox
      aria-label={`Payment checked for ${mofNo}`}
      checked={checked}
      disabled={!canTick || pending}
      onCheckedChange={(value) =>
        startTransition(async () => {
          const result = await setPaymentChecked(mofId, value === true);
          if (result.error) toast.error(result.error);
        })
      }
    />
  );
}
