/** The Full register's one Customer cell: "Bernice (012-2962608)". */
export function customerText(
  name: string | null,
  phone: string | null,
): string {
  // Orders keyed before name and phone were split may hold both in the contact.
  if (name && phone && !phone.includes(name)) return `${name} (${phone})`;
  return phone || name || "";
}

const NAME_AND_PHONE = /^(.*?)\s*\(([^()]*\d[^()]*)\)$/;
const PHONE = /^\+?[\d\s-]{7,}$/;

/** A typed Customer cell back into the name and the phone the database keeps. */
export function splitCustomer(text: string) {
  const typed = text.trim();
  const both = NAME_AND_PHONE.exec(typed);
  if (both) {
    return { customerName: both[1] ?? "", customerMobile: both[2] ?? "" };
  }
  return PHONE.test(typed)
    ? { customerName: "", customerMobile: typed }
    : { customerName: typed, customerMobile: "" };
}
