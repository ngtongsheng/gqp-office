import { z } from "zod";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import type { DeliveredEarlier, DoLine } from "@/lib/domain/delivery-order";
import { missingDeliveryChecks } from "@/lib/domain/delivery-status";
import type { JobPeople } from "@/lib/domain/job-team";
import { createClient } from "@/lib/supabase/server";
import { loadDoLines } from "../installation/do-data";
import type { OrderedProduct } from "../installation/do-lines-dialog";
import type { JobRow } from "../installation/job-form";
import { loadJobPeople } from "../installation/job-people-data";
import {
  JOB_COLUMNS,
  jobRows,
  ORDER_COLUMNS,
  orderRows,
  toJobRow,
} from "../mofs/[id]/job-data";
import { LineUnit, LineUnitLabel } from "../mofs/schemas";
import type { DeliveryLogRow } from "./delivery-log-data";
import { deliveredEarlier } from "./earlier-deliveries";

/** What the Items and Edit buttons on one DO need, the same as the MOF page gives them. */
export type DoEditPieces = {
  mofId: string;
  mofNo: string;
  job: JobRow;
  lines: DoLine[];
  earlier: DeliveredEarlier[];
  ordered: OrderedProduct[];
  defaultInstaller: string;
  missingChecks: string[];
};

export type DoEditing = {
  team: { id: string; name: string }[];
  people: JobPeople;
  /** Only the MD may correct a DO no. the app issued. */
  canCorrectDoNo: boolean;
  byJob: Map<string, DoEditPieces>;
};

const mofRows = z.array(
  z.object({
    id: z.string(),
    installer_name: z.string().nullable(),
    payment_checked: z.boolean(),
    mof_lines: z.array(
      z.object({
        product: z.string(),
        product_code: z.string().nullable(),
        qty: z.number(),
        unit: LineUnit,
      }),
    ),
  }),
);

/** Everything the DO buttons need for the DOs shown, in a few queries rather than one per DO. */
export async function loadDoEditing(
  rows: DeliveryLogRow[],
  canCorrectDoNo: boolean,
): Promise<DoEditing> {
  const supabase = await createClient();
  const jobIds = rows.map((row) => row.jobId);
  const mofIds = [...new Set(rows.map((row) => row.mofId))];
  const [jobsResult, ordersResult, mofsResult, linesByJob, team, people] =
    await Promise.all([
      supabase.from("jobs").select(JOB_COLUMNS).in("id", jobIds),
      supabase
        .from("delivery_orders")
        .select(ORDER_COLUMNS)
        .in("job_id", jobIds),
      supabase
        .from("mofs")
        .select(
          "id, installer_name, payment_checked, mof_lines(product, product_code, qty, unit)",
        )
        .in("id", mofIds),
      loadDoLines(supabase, mofIds),
      getTeamDirectory(),
      loadJobPeople(),
    ]);
  if (jobsResult.error) {
    throw new Error(`Could not load jobs: ${jobsResult.error.message}`);
  }
  if (ordersResult.error) {
    throw new Error(`Could not load DOs: ${ordersResult.error.message}`);
  }
  if (mofsResult.error) {
    throw new Error(`Could not load MOFs: ${mofsResult.error.message}`);
  }

  const orders = new Map(
    orderRows
      .parse(ordersResult.data)
      .map((order) => [order.job_id, order] as const),
  );
  const jobs = new Map(
    jobRows
      .parse(jobsResult.data)
      .map((job) => [job.id, toJobRow(job, orders.get(job.id))] as const),
  );
  const mofs = new Map(
    mofRows.parse(mofsResult.data).map((mof) => [mof.id, mof] as const),
  );

  const byJob = new Map<string, DoEditPieces>();
  for (const row of rows) {
    const job = jobs.get(row.jobId);
    const mof = mofs.get(row.mofId);
    if (!job || !mof) continue;
    byJob.set(row.jobId, {
      mofId: row.mofId,
      mofNo: row.mofNo,
      job,
      lines: linesByJob.get(row.jobId) ?? [],
      earlier: deliveredEarlier(
        row.jobId,
        rows
          .filter((other) => other.mofId === row.mofId)
          .map((other) => ({ jobId: other.jobId, status: other.jobStatus })),
        linesByJob,
      ),
      ordered: mof.mof_lines.map((line) => ({
        product: line.product,
        code: line.product_code ?? "",
        qty: line.qty,
        unit: LineUnitLabel[line.unit],
      })),
      defaultInstaller: mof.installer_name ?? "",
      missingChecks: missingDeliveryChecks({
        paymentChecked: mof.payment_checked,
      }),
    });
  }
  return { team, people, canCorrectDoNo, byJob };
}
