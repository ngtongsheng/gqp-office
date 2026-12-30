"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="print:hidden"
      onClick={() => window.print()}
    >
      <Printer aria-hidden data-icon="inline-start" />
      Print
    </Button>
  );
}
