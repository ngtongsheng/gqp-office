import { z } from "zod";
import type { JobRole } from "@/lib/auth/job-role";
import {
  matchesPayment,
  PAYMENT_FILTERS,
  type PaymentFacts,
} from "./payment-filter";
import { MofStage } from "./schemas";

/** The stage filter's "All ongoing": every order not closed or cancelled. */
export const ONGOING = "ongoing";

// Anything unrecognised falls back to all stages and everyone.
const filterParams = z.object({
  stage: z
    .union([MofStage, z.literal(ONGOING)])
    .optional()
    .catch(undefined),
  person: z.uuid().optional().catch(undefined),
  pay: z.enum(PAYMENT_FILTERS).optional().catch(undefined),
});
export type MofFilters = z.infer<typeof filterParams>;

export function parseMofFilters(
  params: Record<string, string | string[] | undefined>,
): MofFilters {
  return filterParams.parse({
    stage: params.stage,
    person: params.person,
    pay: params.pay,
  });
}

/** Salespeople see "My Sales"; the MD, Purchasing and HR & Accounts see the whole register. */
export const seesOnlyOwnMofs = (jobRole: JobRole): boolean =>
  jobRole === "bd" || jobRole === "sales";

export type Filterable = {
  stage: MofStage;
  salespersonId: string;
  secondSalespersonId: string | null;
} & Partial<PaymentFacts>;

const matchesStage = (stage: MofStage, wanted: MofFilters["stage"]) => {
  if (!wanted) return true;
  if (wanted === ONGOING) return stage !== "closed" && stage !== "cancelled";
  return stage === wanted;
};

// A row without money on it is left to the caller, which looks the payments up.
const matchesMoney = (row: Filterable, wanted: MofFilters["pay"]) => {
  const { invoice, received, invoiceNo = null, invoiceDate = null } = row;
  if (!wanted || invoice === undefined || received === undefined) return true;
  return (
    row.stage !== "cancelled" &&
    matchesPayment({ invoice, received, invoiceNo, invoiceDate }, wanted)
  );
};

/** A person is on an MOF as its salesperson or its second salesperson. */
export function filterMofs<Row extends Filterable>(
  rows: Row[],
  filters: MofFilters,
): Row[] {
  return rows.filter(
    (row) =>
      matchesStage(row.stage, filters.stage) &&
      matchesMoney(row, filters.pay) &&
      (!filters.person ||
        row.salespersonId === filters.person ||
        row.secondSalespersonId === filters.person),
  );
}

/** Salespeople only ever get their own MOFs, whatever the address bar says. */
export function visibleMofs<Row extends Filterable>(
  rows: Row[],
  me: { id: string; jobRole: JobRole },
  filters: MofFilters,
): Row[] {
  const scoped = seesOnlyOwnMofs(me.jobRole)
    ? filterMofs(rows, { person: me.id })
    : rows;
  return filterMofs(scoped, filters);
}
