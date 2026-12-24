import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "../../src/lib/format/date.ts";
import { exampleId } from "./ids.ts";
import type { BuildContext, ExampleTable, Row } from "./types.ts";

const CATEGORIES = [
  "Full Piece Sample",
  "Printing & Stationery",
  "Digital Marketing",
  "Logistics & Courier",
  "Events & Exhibitions",
] as const;
type MarketingCategoryIds = Record<(typeof CATEGORIES)[number], string>;
export type MarketingContext = BuildContext & {
  marketingCategories: MarketingCategoryIds;
};

/**
 * The ids of the categories the example expenses use. The migration made them with random
 * ids, so they are found by name; one the team renamed or removed is added again. The reset
 * never deletes a category.
 */
export async function ensureMarketingCategories(
  supabase: SupabaseClient,
): Promise<MarketingCategoryIds> {
  const { data, error } = await supabase
    .from("marketing_categories")
    .select("id, name")
    .in("name", [...CATEGORIES]);
  if (error) {
    throw new Error(`Could not read marketing categories: ${error.message}`);
  }
  const ids = new Map(data.map((row) => [String(row.name), String(row.id)]));
  const missing = CATEGORIES.filter((name) => !ids.has(name)).map((name) => ({
    id: exampleId("marketing_categories", name),
    name,
  }));
  if (missing.length > 0) {
    const added = await supabase.from("marketing_categories").insert(missing);
    if (added.error) {
      throw new Error(
        `Could not add marketing categories: ${added.error.message}`,
      );
    }
    for (const { id, name } of missing) ids.set(name, id);
  }
  return Object.fromEntries(ids) as MarketingCategoryIds;
}

const vendorId = (key: string) => exampleId("marketing_vendors", key);
const eventId = (key: string) => exampleId("marketing_events", key);

/** Vendors, two events, a few months of expenses, one low prepaid account and two give-aways. */
export function buildMarketing({
  people,
  today,
  marketingCategories,
}: MarketingContext): ExampleTable[] {
  const ago = (days: number) => addDays(today, -days);
  const withIds = (table: string, seeds: Array<Row & { key: string }>): Row[] =>
    seeds.map(({ key, ...row }) => ({ id: exampleId(table, key), ...row }));

  // The first three vendors and expenses are the demo's.
  const vendors = withIds("marketing_vendors", [
    {
      key: "supplier",
      kind: "company",
      name: "Example Supplier Sdn Bhd",
      supplies: "samples_catalogues",
      contact_person: "Ms Tan",
      phone: "03-5510 2200",
    },
    {
      key: "courier",
      kind: "company",
      name: "Example Courier",
      supplies: "courier_logistics",
    },
    {
      key: "print",
      kind: "company",
      name: "Example Print Sdn Bhd",
      supplies: "printing",
      email: "orders@example.invalid",
    },
    {
      key: "maker",
      kind: "company",
      name: "Example Sample Maker",
      supplies: "folders_sample_boards",
      low_balance_alert: 2000,
    },
    {
      key: "freelancer",
      kind: "part_timer",
      name: "Example Part-timer – Nadia",
      skills: ["social_media", "photography"],
      rate: "RM 600 a month",
      portfolio_url: "https://example.com/nadia",
      phone: "012-700 1122",
    },
  ]);

  const events = withIds("marketing_events", [
    {
      key: "expo",
      name: "Example – Home & Design Expo",
      starts_on: addDays(today, 20),
      ends_on: addDays(today, 22),
      venue: "KLCC Convention Centre",
      budget: 8000,
      notes: "Booth 3B12.",
    },
    {
      key: "open-day",
      name: "Example – Architects' open day",
      starts_on: ago(40),
      ends_on: ago(40),
      venue: "GQ showroom",
    },
  ]);

  const costSeeds: Array<
    [string, string, string, number, string, number, string | null]
  > = [
    // key, cost group, description, rate (RM), unit, qty, foreign amount
    ["booth", "Booth", "Booth rental 3 x 3 m", 3500, "ls", 1, null],
    ["panels", "Booth", "Carpet display panels", 1750, "ls", 1, "RMB 2700"],
    ["banners", "Printing", "Roll-up banners", 150, "pc", 4, null],
  ];
  const costs = withIds(
    "marketing_event_costs",
    costSeeds.map(
      ([key, group, description, rate, unit, qty, foreignAmount]) => ({
        key,
        event_id: eventId("expo"),
        cost_group: group,
        description,
        rate,
        unit,
        qty,
        foreign_amount: foreignAmount,
      }),
    ),
  );

  const demoNote = "Example row – import your Excel to replace";
  const expenses = withIds("marketing_expenses", [
    {
      key: "catalogue",
      spent_on: ago(75),
      category_id: marketingCategories["Full Piece Sample"],
      description: "Catalogue – example",
      vendor_id: vendorId("supplier"),
      invoice_ref: "INV-001",
      amount: 450,
      amount_rm: 450,
      remarks: demoNote,
      created_by: people.jess,
    },
    {
      key: "courier",
      spent_on: ago(66),
      category_id: marketingCategories["Logistics & Courier"],
      description: "Courier – local",
      vendor_id: vendorId("courier"),
      amount: 85,
      amount_rm: 85,
      payment_method: "company_card",
      created_by: people.jess,
    },
    {
      key: "stickers",
      spent_on: ago(42),
      category_id: marketingCategories["Printing & Stationery"],
      description: "Stickers",
      vendor_id: vendorId("print"),
      invoice_ref: "Q-22",
      amount: 320,
      amount_rm: 320,
      created_by: people.waimun,
    },
    {
      key: "social",
      spent_on: ago(14),
      category_id: marketingCategories["Digital Marketing"],
      description: "Social media posts for the month",
      vendor_id: vendorId("freelancer"),
      amount: 600,
      amount_rm: 600,
      created_by: people.jess,
    },
    {
      key: "display",
      spent_on: ago(3),
      category_id: marketingCategories["Events & Exhibitions"],
      description: "Carpet display panels",
      vendor_id: vendorId("maker"),
      currency: "RMB",
      amount: 2700,
      amount_rm: 1750,
      event_id: eventId("expo"),
      payment_method: "prepaid",
      created_by: people.waimun,
    },
  ]);

  const prepaid = withIds("marketing_prepaid_entries", [
    {
      key: "top-up",
      entry_on: ago(60),
      vendor_id: vendorId("maker"),
      kind: "top_up",
      description: "Deposit for sample folders",
      foreign_currency: "RMB",
      foreign_amount: 7700,
      amount_rm: 5000,
    },
    {
      key: "folders",
      entry_on: ago(30),
      vendor_id: vendorId("maker"),
      kind: "deduction",
      description: "Meridian Interiors - sample folders",
      amount_rm: 2100,
      marketing_foc: true,
    },
    {
      key: "panels",
      entry_on: ago(3),
      vendor_id: vendorId("maker"),
      kind: "deduction",
      description: "GQ - expo display panels",
      amount_rm: 1750,
    },
  ]);

  const giveaways = withIds("marketing_giveaways", [
    {
      key: "boards",
      given_on: ago(25),
      supplier: "Example Supplier Sdn Bhd",
      invoice_no: "INV-001",
      item: "Carpet sample boards",
      given_to: "Meridian Interiors",
      qty: 4,
      unit_cost: 35,
    },
    {
      key: "catalogues",
      given_on: ago(6),
      item: "Wallpaper catalogue",
      given_to: "SLA Architects",
      qty: 2,
      unit_cost: 60,
    },
  ]);

  return [
    { table: "marketing_vendors", key: "id", rows: vendors },
    { table: "marketing_events", key: "id", rows: events },
    { table: "marketing_event_costs", key: "id", rows: costs },
    { table: "marketing_expenses", key: "id", rows: expenses },
    { table: "marketing_prepaid_entries", key: "id", rows: prepaid },
    { table: "marketing_giveaways", key: "id", rows: giveaways },
  ];
}
