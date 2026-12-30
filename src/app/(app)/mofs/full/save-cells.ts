"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canKeyInMof } from "@/lib/auth/job-role";
import { seesMofCost } from "@/lib/auth/page-access";
import { requirePage } from "@/lib/auth/require-page";
import { canMoveStage, moveWarning } from "@/lib/domain/mof-stages";
import { logServerError } from "@/lib/log-server-error";
import { createClient } from "@/lib/supabase/server";
import { MofStage } from "../schemas";
import { cellEditsSchema, toCellRows } from "./cell-edits";

export type SaveCellsResult = { error: string | null; warnings?: string[] };

const NOT_EDITOR =
  "Only the MD, Purchasing, HR & Accounts or Sales support can change an MOF.";
const TRY_AGAIN = "Could not save. Try again.";

const currentRows = z.array(
  z.object({
    id: z.string(),
    mof_no: z.string(),
    stage: MofStage,
    delivery_orders: z.array(z.object({ payment_checked: z.boolean() })),
  }),
);

/** Saves the cells typed into the Full register, all or nothing. */
export async function saveMofCells(input: unknown): Promise<SaveCellsResult> {
  const me = await requirePage("mof");
  if (!canKeyInMof(me.jobRole)) return { error: NOT_EDITOR };

  const parsed = cellEditsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check what you typed.",
    };
  }
  const edits = parsed.data;
  if (edits.some((e) => e.cost !== undefined) && !(await seesMofCost(me))) {
    return { error: "You can't change the cost." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mofs")
    .select("id, mof_no, stage, delivery_orders(payment_checked)")
    .in(
      "id",
      edits.map((edit) => edit.id),
    );
  if (error) {
    logServerError("Could not load MOFs to save cells", error, {
      profileId: me.id,
    });
    return { error: TRY_AGAIN };
  }
  const current = new Map(currentRows.parse(data).map((row) => [row.id, row]));

  const warnings: string[] = [];
  for (const edit of edits) {
    const mof = current.get(edit.id);
    if (!mof) return { error: "An MOF was not found. Reload the page." };
    if (edit.stage === undefined || edit.stage === mof.stage) continue;
    if (!canMoveStage(mof.stage, edit.stage)) {
      return { error: `${mof.mof_no} can't move to that stage.` };
    }
    const warning = moveWarning(
      mof.stage,
      edit.stage,
      mof.delivery_orders.every((order) => order.payment_checked),
    );
    if (warning) warnings.push(`${mof.mof_no}: ${warning}`);
  }

  const saved = await supabase.rpc("save_mof_cells", {
    rows: toCellRows(edits),
  });
  if (saved.error) {
    // The database words the completed-job refusal for the person.
    if (saved.error.code === "22023") return { error: saved.error.message };
    if (saved.error.code === "42501") return { error: NOT_EDITOR };
    logServerError("Could not save MOF cells", saved.error, {
      profileId: me.id,
    });
    return { error: TRY_AGAIN };
  }

  revalidatePath("/mofs");
  return { error: null, warnings };
}
