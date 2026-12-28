"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canEditRegister, canPrepareDo } from "@/lib/auth/job-role";
import { requirePage } from "@/lib/auth/require-page";
import { textField } from "@/lib/form/form-fields";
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

const details = z.object({
  jobId: z.uuid(),
  billAddress: z.string().trim().max(500, "Keep the address shorter."),
  siteContactName: z.string().trim().max(200),
  siteContactMobile: z.string().trim().max(50),
  officePicId: z.union([z.literal("").transform(() => null), z.uuid()]),
  clientPoNo: z.string().trim().max(100),
});

export async function saveDeliveryDetails(
  formData: FormData,
): Promise<{ error: string | null }> {
  const me = await requirePage("do");
  if (!canPrepareDo(me.jobRole)) {
    return { error: "You cannot change delivery details." };
  }
  const parsed = details.safeParse(
    Object.fromEntries(
      Object.keys(details.shape).map((key) => [key, textField(formData, key)]),
    ),
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  }
  const form = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_delivery_details", {
    p_job_id: form.jobId,
    p_bill_address: form.billAddress,
    p_site_contact_name: form.siteContactName,
    p_site_contact_mobile: form.siteContactMobile,
    p_office_pic_id: form.officePicId,
    p_client_po: form.clientPoNo,
  });
  if (error) {
    logServerError("Could not save the delivery details", error, {
      profileId: me.id,
      recordId: form.jobId,
    });
    return { error: "Could not save. Try again." };
  }

  revalidatePath("/delivery-orders");
  revalidatePath(`/mofs/${data}`);
  return { error: null };
}
