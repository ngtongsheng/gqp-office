import type { createClient } from "@/lib/supabase/server";
import type { ImportPlan, PlannedEvent } from "./marketing-excel-plan";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const eventDetails = (details: NonNullable<PlannedEvent["details"]>) => ({
  starts_on: details.startsOn,
  ends_on: details.endsOn,
  venue: details.venue,
  budget: details.budget,
  notes: details.notes,
});

/** The plan with the keys the database function `import_marketing` reads. */
function marketingImportPayload(plan: ImportPlan) {
  return {
    found: plan.found,
    new_categories: plan.newCategories,
    vendors: [
      ...new Set(
        [...plan.expenses, ...plan.prepaid].map((line) => line.vendor),
      ),
    ],
    new_events: plan.events
      .filter((event) => event.isNew)
      .map((event) => ({
        id: event.id,
        name: event.name,
        ...(event.details ? eventDetails(event.details) : {}),
      })),
    event_details: plan.events.flatMap((event) =>
      event.isNew || !event.details
        ? []
        : [{ id: event.id, ...eventDetails(event.details) }],
    ),
    costs: plan.costs.map((c) => ({
      event_id: c.eventId,
      cost_group: c.costGroup,
      description: c.description,
      supplier_ref: c.supplierRef,
      foreign_amount: c.foreignAmount,
      rate: c.rate,
      unit: c.unit,
      qty: c.qty,
      remarks: c.remarks,
    })),
    expenses: plan.expenses.map((e) => ({
      spent_on: e.spentOn,
      category_id: e.categoryId,
      description: e.description,
      vendor: e.vendor,
      invoice_ref: e.invoiceRef,
      currency: e.currency,
      amount: e.amount,
      amount_rm: e.amountRm,
      event_id: e.eventId,
      payment_method: e.paymentMethod,
      remarks: e.remarks,
    })),
    prepaid: plan.prepaid.map((p) => ({
      entry_on: p.entryOn,
      vendor: p.vendor,
      kind: p.kind,
      description: p.description,
      foreign_currency: p.foreignCurrency,
      foreign_amount: p.foreignAmount,
      amount_rm: p.amountRm,
      mof_ref: p.mofRef,
      marketing_foc: p.marketingFoc,
      remarks: p.remarks,
    })),
    giveaways: plan.giveaways.map((g) => ({
      given_on: g.givenOn,
      supplier: g.supplier,
      invoice_no: g.invoiceNo,
      item: g.item,
      given_to: g.givenTo,
      qty: g.qty,
      unit_cost: g.unitCost,
    })),
  };
}

/**
 * Writes a checked plan: the database saves all of it or nothing. Replace mode swaps only the
 * kinds of sheet the file has. Returns the database error, if any.
 */
export async function applyMarketingImport(
  supabase: Supabase,
  plan: ImportPlan,
  replace: boolean,
) {
  const { error } = await supabase.rpc("import_marketing", {
    plan: marketingImportPayload(plan),
    replace_existing: replace,
  });
  return { error };
}
