"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canEditRegister } from "@/lib/auth/job-role";
import { requirePage } from "@/lib/auth/require-page";
import { logServerError } from "@/lib/log-server-error";
import { createClient } from "@/lib/supabase/server";

const request = z.object({ mofId: z.uuid(), checked: z.boolean() });

export async function setPaymentChecked(
  mofId: string,
  checked: boolean,
): Promise<{ error: string | null }> {
  const me = await requirePage("do");
  const notAllowed = {
    error: "Only the MD, Purchasing or HR & Accounts can tick this.",
  };
  if (!canEditRegister(me.jobRole)) return notAllowed;
  const parsed = request.safeParse({ mofId, checked });
  if (!parsed.success) return { error: "Could not save. Reload the page." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mofs")
    .update({ payment_checked: parsed.data.checked })
    .eq("id", parsed.data.mofId)
    .select("id");
  if (error) {
    logServerError("Could not tick the payment check", error, {
      profileId: me.id,
      recordId: mofId,
    });
    return { error: "Could not save. Try again." };
  }
  if (data.length === 0) return notAllowed;

  revalidatePath("/delivery-orders");
  revalidatePath(`/mofs/${parsed.data.mofId}`);
  return { error: null };
}
