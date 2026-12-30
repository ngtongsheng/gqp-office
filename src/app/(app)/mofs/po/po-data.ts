import { z } from "zod";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import {
  SUPPLIER_PO_STATUSES,
  supplierPoNumber,
} from "@/lib/domain/supplier-po";
import { isUnijoy, unijoyM2 } from "@/lib/domain/unijoy";
import { todayMyt } from "@/lib/format/date";
import { createClient } from "@/lib/supabase/server";
import { StockType, StockTypeLabel } from "../schemas";
import { poSteps, poTiming } from "./po-tracking";

const poRows = z.array(
  z.object({
    id: z.string(),
    zoho_no: z.string(),
    supplier: z.string(),
    po_date: z.string(),
    lead_time_days: z.number(),
    status: z.enum(SUPPLIER_PO_STATUSES),
    notes: z.string().nullable(),
    mofs: z
      .object({
        id: z.string(),
        mof_no: z.string(),
        company_name: z.string(),
        project_name: z.string(),
        salesperson_id: z.string(),
        mof_lines: z.array(
          z.object({
            supplier: z.string().nullable(),
            stock_type: StockType,
            area_m2: z.number(),
          }),
        ),
      })
      .nullable(),
  }),
);

/** Every supplier PO the person may see, newest first, as the tracking sheet shows it. */
export async function loadPoTracking() {
  const supabase = await createClient();
  const [result, team] = await Promise.all([
    supabase
      .from("supplier_pos")
      .select(
        "id, zoho_no, supplier, po_date, lead_time_days, status, notes, mofs(id, mof_no, company_name, project_name, salesperson_id, mof_lines(supplier, stock_type, area_m2))",
      )
      .order("po_date", { ascending: false })
      .order("zoho_no", { ascending: false }),
    getTeamDirectory(),
  ]);
  if (result.error) {
    throw new Error(`Could not load supplier POs: ${result.error.message}`);
  }
  const names = new Map(team.map((member) => [member.id, member.name]));
  const today = todayMyt();

  return poRows.parse(result.data).flatMap(({ mofs: mof, ...po }) => {
    if (!mof) return [];
    const lines = mof.mof_lines.filter(
      (line) =>
        (line.supplier ?? "").trim().toLowerCase() ===
        po.supplier.toLowerCase(),
    );
    return {
      id: po.id,
      mofId: mof.id,
      mofNo: mof.mof_no,
      poNo: supplierPoNumber(mof.mof_no, po.zoho_no),
      company: mof.company_name,
      project: mof.project_name,
      salesperson: names.get(mof.salesperson_id) ?? "Unnamed",
      supplier: po.supplier,
      origin: [
        ...new Set(lines.map((line) => StockTypeLabel[line.stock_type])),
      ].join(", "),
      unijoyM2: isUnijoy(po.supplier)
        ? unijoyM2(
            lines.map((line) => ({
              supplier: line.supplier,
              areaM2: line.area_m2,
            })),
          )
        : null,
      poDate: po.po_date,
      status: po.status,
      ...poTiming(
        {
          poDate: po.po_date,
          leadTimeDays: po.lead_time_days,
          status: po.status,
        },
        today,
      ),
      ...poSteps(po.status),
      remarks: po.notes ?? "",
    };
  });
}
