import { z } from "zod";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import { DO_PRODUCTS } from "@/lib/domain/delivery-order";
import {
  deliveryStatus,
  JOB_STATUSES,
  pastOrderProgress,
} from "@/lib/domain/delivery-status";
import {
  isFinalStage,
  MOF_STAGES,
  type MofStageKey,
} from "@/lib/domain/mof-stages";
import {
  daysOutstanding,
  type Margin,
  marginOf,
  receivedPct,
} from "@/lib/domain/mof-summary";
import {
  needsSupplierPo,
  orderTotal,
  totalAreaM2,
} from "@/lib/domain/mof-totals";
import {
  SITE_STAGES,
  type SiteStage,
  siteStagePercent,
} from "@/lib/domain/site-stage";
import {
  hasLiveSupplierPo,
  SUPPLIER_PO_STATUS_LABEL,
  SUPPLIER_PO_STATUSES,
} from "@/lib/domain/supplier-po";
import {
  isUnijoy,
  PAST_ORDER_PRODUCT,
  UNIJOY,
  unijoyM2,
} from "@/lib/domain/unijoy";
import { todayMyt } from "@/lib/format/date";
import { fromCents, sumRm, toCents } from "@/lib/format/money";
import { roundQuantity } from "@/lib/format/quantity";
import { createClient } from "@/lib/supabase/server";
import { mofPeople } from "../mof-people";
import { JobScope, LineUnit, StockType, StockTypeLabel } from "../schemas";

const mofRows = z.array(
  z.object({
    id: z.string(),
    mof_no: z.string(),
    loa_date: z.string(),
    salesperson_id: z.string(),
    second_salesperson_id: z.string().nullable(),
    company_name: z.string(),
    project_name: z.string(),
    customer_contact: z.string().nullable(),
    customer_name: z.string().nullable(),
    customer_mobile: z.string().nullable(),
    accounts_contact: z.string().nullable(),
    scope: JobScope,
    installer_name: z.string().nullable(),
    contract_sum: z.number(),
    vo_amount: z.number(),
    retention_pct: z.number().nullable(),
    invoice_no: z.string().nullable(),
    invoice_date: z.string().nullable(),
    delivery_orders: z.array(
      z.object({
        payment_checked: z.boolean(),
        is_final: z.boolean(),
        jobs: z.object({ status: z.enum(JOB_STATUSES) }),
      }),
    ),
    site_stage: z.enum(SITE_STAGES),
    latest_update: z.string().nullable(),
    latest_update_on: z.string().nullable(),
    approvals_in_writing: z.boolean(),
    artwork_signed_off: z.boolean(),
    down_payment_received: z.boolean(),
    delivery_date: z.string().nullable(),
    stage: z.enum(MOF_STAGES),
    mof_lines: z.array(
      z.object({
        product: z.string(),
        supplier: z.string().nullable(),
        stock_type: StockType,
        qty: z.number(),
        unit: LineUnit,
        area_m2: z.number(),
      }),
    ),
    payments: z.array(z.object({ amount: z.number() })),
    supplier_pos: z.array(z.object({ status: z.enum(SUPPLIER_PO_STATUSES) })),
  }),
);

const costRows = z.array(z.object({ mof_id: z.string(), cost: z.number() }));

export type SummaryRow = {
  id: string;
  mofNo: string;
  loaDate: string;
  salespersonId: string;
  secondSalespersonId: string | null;
  people: string;
  companyName: string;
  projectName: string;
  customerContact: string | null;
  customerName: string | null;
  customerMobile: string | null;
  accountsContact: string | null;
  scope: z.infer<typeof JobScope>;
  /** The floor types on the MOF, without adhesive or accessories. */
  products: string;
  /** Where the goods come from, e.g. "Indent". */
  stock: string;
  /** A supplier PO is raised and not cancelled. */
  poTracked: boolean;
  siteStage: SiteStage;
  /** How far the deliveries are, e.g. "Delivery scheduled". */
  delivery: string;
  /** How many of the three checks before proceeding are ticked. */
  ticks: number;
  latestUpdate: string | null;
  latestUpdateOn: string | null;
  /** m² on the Unijoy product lines. */
  unijoyM2: number;
  /** The product lines' quantities added up. */
  qty: number;
  /** The quantity when the MOF has exactly one product line. */
  onlyLineQty: number | null;
  /** No products keyed, so the Unijoy m² may be typed. */
  unijoyTypeable: boolean;
  /** Where the supplier POs are, e.g. "Shipping". */
  shipment: string;
  /** The site's progress in percent. */
  progress: number;
  installer: string | null;
  invoice: number;
  received: number;
  balance: number;
  receivedPct: number | null;
  retentionPct: number | null;
  invoiceNo: string | null;
  invoiceDate: string | null;
  daysOutstanding: number | null;
  /** Null when no cost has been entered yet. */
  cost: number | null;
  margin: Margin | null;
  areaM2: number;
  deliveryDate: string | null;
  stage: MofStageKey;
  dos: number;
  /** How many of them have payment checked. */
  dosPaymentChecked: number;
  /** Needs a supplier PO (indent, custom made or big order) and has none yet. */
  missingSupplierPo: boolean;
};

/** Sum for the footer line: cancelled MOFs are left out. */
export type SummaryTotals = {
  count: number;
  invoice: number;
  received: number;
  balance: number;
  cost: number;
  margin: number;
  marginPct: number | null;
};

/**
 * One line per MOF the signed-in person can see, newest first. Cost is read only for a person who
 * may see it; without it every cost and margin is null.
 */
export async function loadSummary(seesCost: boolean): Promise<SummaryRow[]> {
  const supabase = await createClient();
  const [mofsResult, costsResult, team] = await Promise.all([
    supabase
      .from("mofs")
      .select(
        "id, mof_no, loa_date, salesperson_id, second_salesperson_id, company_name, project_name, customer_contact, customer_name, customer_mobile, accounts_contact, scope, installer_name, contract_sum, vo_amount, retention_pct, invoice_no, invoice_date, delivery_date, stage, delivery_orders(payment_checked, is_final, jobs!inner(status)), site_stage, latest_update, latest_update_on, approvals_in_writing, artwork_signed_off, down_payment_received, mof_lines(product, supplier, stock_type, qty, unit, area_m2), payments(amount), supplier_pos(status)",
      )
      .order("loa_date", { ascending: false })
      .order("mof_no", { ascending: false }),
    seesCost
      ? supabase.from("mof_cost_totals").select("mof_id, cost")
      : { data: [], error: null },
    getTeamDirectory(),
  ]);
  if (mofsResult.error) {
    throw new Error(`Could not load the summary: ${mofsResult.error.message}`);
  }
  if (costsResult.error) {
    throw new Error(`Could not load the costs: ${costsResult.error.message}`);
  }
  const costOf = new Map(
    costRows.parse(costsResult.data).map((row) => [row.mof_id, row.cost]),
  );
  const nameOf = new Map(team.map((member) => [member.id, member.name]));
  const today = todayMyt();

  return mofRows.parse(mofsResult.data).map((row) => {
    const invoice = orderTotal({
      contractSum: row.contract_sum,
      voAmount: row.vo_amount,
    });
    const received = sumRm(row.payments.map((payment) => payment.amount));
    const balance = fromCents(
      Math.max(0, toCents(invoice) - toCents(received)),
    );
    const cost = costOf.get(row.id) ?? null;
    const lines = row.mof_lines.map((line) => ({
      stockType: line.stock_type,
      qty: line.qty,
      unit: line.unit,
      areaM2: line.area_m2,
    }));
    const past = pastOrderProgress(
      {
        mofDate: row.loa_date,
        stage: row.stage,
        deliveryDate: row.delivery_date,
        deliveryOrders: row.delivery_orders.length,
      },
      todayMyt(),
    );
    // Never moves a site back from where a visit or a person already put it.
    const siteStage =
      past && SITE_STAGES.indexOf(past) > SITE_STAGES.indexOf(row.site_stage)
        ? past
        : row.site_stage;
    return {
      id: row.id,
      mofNo: row.mof_no,
      loaDate: row.loa_date,
      salespersonId: row.salesperson_id,
      secondSalespersonId: row.second_salesperson_id,
      people: mofPeople(
        {
          salespersonId: row.salesperson_id,
          secondSalespersonId: row.second_salesperson_id,
        },
        nameOf,
      ),
      companyName: row.company_name,
      projectName: row.project_name,
      customerContact: row.customer_contact,
      customerName: row.customer_name,
      customerMobile: row.customer_mobile,
      accountsContact: row.accounts_contact,
      scope: row.scope,
      products: mainProducts(row.mof_lines),
      stock: [
        ...new Set(
          row.mof_lines.map((line) => StockTypeLabel[line.stock_type]),
        ),
      ].join(", "),
      poTracked: hasLiveSupplierPo(row.supplier_pos),
      siteStage,
      delivery: past
        ? "Delivered"
        : deliveryStatus(
            row.delivery_orders.map((order) => ({
              status: order.jobs.status,
              isFinal: order.is_final,
            })),
          ).label,
      ticks: [
        row.approvals_in_writing,
        row.artwork_signed_off,
        row.down_payment_received,
      ].filter(Boolean).length,
      latestUpdate: row.latest_update,
      latestUpdateOn: row.latest_update_on,
      unijoyM2: unijoyM2(
        row.mof_lines.map((line) => ({
          supplier: line.supplier,
          areaM2: line.area_m2,
        })),
      ),
      onlyLineQty: row.mof_lines.length === 1 ? row.mof_lines[0].qty : null,
      unijoyTypeable:
        row.mof_lines.length === 0 ||
        (row.mof_lines.length === 1 &&
          row.mof_lines[0].product === PAST_ORDER_PRODUCT),
      qty: roundQuantity(
        row.mof_lines.reduce((total, line) => total + line.qty, 0),
      ),
      shipment: [
        ...new Set(
          row.supplier_pos
            .filter((po) => po.status !== "cancelled")
            .map((po) => SUPPLIER_PO_STATUS_LABEL[po.status]),
        ),
      ].join(", "),
      progress: siteStagePercent(siteStage),
      installer: row.installer_name,
      invoice,
      received,
      balance,
      receivedPct: receivedPct(invoice, received),
      retentionPct: row.retention_pct,
      invoiceNo: row.invoice_no,
      invoiceDate: row.invoice_date,
      daysOutstanding: daysOutstanding(row.invoice_date, balance, today),
      cost,
      margin: cost === null ? null : marginOf(invoice, cost),
      areaM2: totalAreaM2(lines),
      missingSupplierPo:
        !isFinalStage(row.stage) &&
        needsSupplierPo(lines, totalAreaM2(lines)) &&
        !hasLiveSupplierPo(row.supplier_pos),
      deliveryDate: row.delivery_date,
      stage: row.stage,
      dos: row.delivery_orders.length,
      dosPaymentChecked: row.delivery_orders.filter((o) => o.payment_checked)
        .length,
    };
  });
}

/** The LOA years there are MOFs in, newest first, always including this year. */
export function summaryYears(
  rows: readonly SummaryRow[],
  thisYear: number,
): number[] {
  return [
    ...new Set([
      thisYear,
      ...rows.map((row) => Number(row.loaDate.slice(0, 4))),
    ]),
  ].sort((a, b) => b - a);
}

/** The year asked for; anything else means every year, so no open order drops off the list. */
export function parseSummaryYear(
  asked: string | string[] | undefined,
  years: readonly number[],
): number | null {
  const year = Number(asked);
  return years.includes(year) ? year : null;
}

/** The MOFs registered (by LOA date) in a year; every MOF when no year is chosen. */
export function inYear<Row extends { loaDate: string }>(
  rows: readonly Row[],
  year: number | null,
): Row[] {
  return year === null
    ? [...rows]
    : rows.filter((row) => row.loaDate.startsWith(`${year}-`));
}

/** Footer figures. Margin counts only MOFs that have a cost, so a missing cost never inflates it. */
export function summaryTotals(rows: readonly SummaryRow[]): SummaryTotals {
  const live = rows.filter((row) => row.stage !== "cancelled");
  const costed = live.filter((row) => row.cost !== null);
  const costedInvoice = sumRm(costed.map((row) => row.invoice));
  const cost = sumRm(costed.map((row) => row.cost ?? 0));
  const { margin, marginPct } = marginOf(costedInvoice, cost);
  return {
    count: live.length,
    invoice: sumRm(live.map((row) => row.invoice)),
    received: sumRm(live.map((row) => row.received)),
    balance: sumRm(live.map((row) => row.balance)),
    cost,
    margin,
    marginPct,
  };
}

/** "Yes" when every DO has payment checked, "1 of 3" when some do; "–" with no DO yet. */
export function paymentCheckedText(row: {
  dos: number;
  dosPaymentChecked: number;
}): string {
  if (row.dos === 0) return "–";
  if (row.dosPaymentChecked === row.dos) return "Yes";
  if (row.dosPaymentChecked === 0) return "No";
  return `${row.dosPaymentChecked} of ${row.dos}`;
}

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** "03" for March, as it appears in a date. */
export const monthValue = (index: number) => String(index + 1).padStart(2, "0");

/** The month asked for; anything else means every month. */
export function parseSummaryMonth(
  asked: string | string[] | undefined,
): string | null {
  const known = MONTHS.map((_, index) => monthValue(index));
  return typeof asked === "string" && known.includes(asked) ? asked : null;
}

export function inMonth<Row extends { loaDate: string }>(
  rows: readonly Row[],
  month: string | null,
): Row[] {
  return month === null
    ? [...rows]
    : rows.filter((row) => row.loaDate.slice(5, 7) === month);
}

/** Where the money stands, in words. */
export function paymentStatus(
  row: Pick<SummaryRow, "invoice" | "received" | "receivedPct" | "invoiceDate">,
): { label: string; tone: "good" | "warn" | "bad" | "neutral" } {
  if (row.invoice > 0 && row.received >= row.invoice) {
    return { label: "Paid in full", tone: "good" };
  }
  if (row.received > 0) {
    return { label: `Part paid ${row.receivedPct ?? 0}%`, tone: "warn" };
  }
  return row.invoiceDate === null
    ? { label: "Not invoiced yet", tone: "neutral" }
    : { label: "Not paid", tone: "bad" };
}

/** Extras that go with a floor, not worth a place on the summary. */
const EXTRAS = ["adhesive", "accessory", "underlay"];

/** Words in products keyed before the list, and the listed type each one means. */
const OLDER_NAMES = [
  ["vinyl plank", "Vinyl Tile"],
  ["broadloom", "Carpet Roll"],
] as const;

/**
 * The floor types on an order, e.g. "Carpet Tile (Unijoy), Carpet Roll": no adhesive or
 * accessories, and no brand or colour. A type with any Unijoy line says so. A product typed freely
 * that names no listed type is shown as it is.
 */
export function mainProducts(
  lines: readonly { product: string; supplier: string | null }[],
): string {
  const types = new Map<string, boolean>();
  for (const { product, supplier } of lines) {
    const text = product.toLowerCase();
    if (EXTRAS.some((extra) => text.includes(extra))) continue;
    const type =
      DO_PRODUCTS.find((listed) => text.includes(listed.toLowerCase())) ??
      OLDER_NAMES.find(([word]) => text.includes(word))?.[1] ??
      product;
    types.set(type, types.get(type) === true || isUnijoy(supplier));
  }
  return [...types]
    .map(([type, unijoy]) => (unijoy ? `${type} (${UNIJOY})` : type))
    .join(", ");
}
