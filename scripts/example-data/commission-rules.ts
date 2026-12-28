import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The example payouts are sized against the default commission rules. The team can change the
 * rules while trying the app on the test copy, so a reseed puts the defaults back first.
 * No saved 'commission' row means the database uses its defaults.
 */
export async function resetCommissionRules(
  supabase: SupabaseClient,
): Promise<void> {
  const { error } = await supabase
    .from("app_settings")
    .delete()
    .in("key", ["commission"]);
  if (error) {
    throw new Error(`Could not reset the commission rules: ${error.message}`);
  }
  const { error: thresholdError } = await supabase
    .from("app_settings")
    .upsert([{ key: "payment_threshold_pct", value: 90 }], {
      onConflict: "key",
    });
  if (thresholdError) {
    throw new Error(
      `Could not reset the payment threshold: ${thresholdError.message}`,
    );
  }
}
