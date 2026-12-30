import Link from "next/link";
import { Button } from "@/components/ui/button";

const TABS = [
  { key: "list", label: "MOFs", href: "/mofs" },
  { key: "summary", label: "Summary", href: "/mofs?tab=summary" },
] as const;

export function RegisterTabs({
  active,
}: {
  active: (typeof TABS)[number]["key"];
}) {
  return (
    <nav aria-label="MOF register views" className="inline-flex gap-1">
      {TABS.map((tab) => (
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
