import { endOfMonth } from "@/lib/domain/calendar-grid";
import type { CalendarDate } from "@/lib/format/date";
import { createClient } from "@/lib/supabase/server";

/** Delivery orders dated in the month, and how many of those are not signed back yet. */
export async function loadDeliveryOrderCounts(month: CalendarDate) {
  const supabase = await createClient();
  const inMonth = () =>
    supabase
      .from("delivery_orders")
      .select("id", { count: "exact", head: true })
      .gte("do_date", month)
      .lte("do_date", endOfMonth(month));
  const [issued, unsigned] = await Promise.all([
    inMonth(),
    inMonth().eq("signed_returned", false),
  ]);
  const error = issued.error ?? unsigned.error;
  if (error) throw new Error(`Could not load DOs: ${error.message}`);
  return { issued: issued.count ?? 0, unsigned: unsigned.count ?? 0 };
}
