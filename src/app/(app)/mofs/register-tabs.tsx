import Link from "next/link";
import { Button } from "@/components/ui/button";

const TABS = [
  { key: "list", label: "MOFs", href: "/mofs" },
  { key: "full", label: "Full register", href: "/mofs?tab=full" },
  { key: "po", label: "PO tracking", href: "/mofs?tab=po" },
  { key: "summary", label: "Summary", href: "/mofs?tab=summary" },
] as const;

export function RegisterTabs({
  active,
  summary,
}: {
  active: (typeof TABS)[number]["key"];
  /** The Summary tab is for the MD and HR & Accounts. */
  summary: boolean;
}) {
  return (
    <nav aria-label="MOF register views" className="inline-flex gap-1">
      {TABS.filter((tab) => summary || tab.key !== "summary").map((tab) => (
        <Button
          key={tab.key}
          asChild
          size="sm"
          variant={active === tab.key ? "default" : "outline"}
        >
          <Link
            href={tab.href}
            aria-current={active === tab.key ? "page" : undefined}
          >
            {tab.label}
          </Link>
        </Button>
      ))}
    </nav>
  );
}
