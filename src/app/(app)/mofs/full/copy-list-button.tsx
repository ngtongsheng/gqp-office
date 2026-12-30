"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Copies the list as tab-separated text, ready to paste into Excel. */
export function CopyListButton({ text }: { text: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("List copied. Paste it into Excel.");
    } catch {
      toast.error("Could not copy here. Use Download Excel instead.");
    }
  }

  return (
    <Button type="button" variant="outline" onClick={copy}>
      <Copy aria-hidden data-icon="inline-start" />
      Copy list
    </Button>
  );
}
