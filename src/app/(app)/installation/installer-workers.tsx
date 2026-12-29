"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { InstallerWorker } from "@/lib/domain/installer";
import { useT } from "@/lib/i18n/language-context";

const BLANK: InstallerWorker = { name: "", mobile: "" };

/** The workers, one row each, to key in like a table. Rows left empty are not saved. */
export function InstallerWorkers({
  workers,
}: {
  workers: readonly InstallerWorker[];
}) {
  const t = useT();
  const [rows, setRows] = useState(() =>
    (workers.length > 0 ? workers : [BLANK, BLANK]).map((worker, key) => ({
      ...worker,
      key,
    })),
  );
  const add = () =>
    setRows((now) => [
      ...now,
      { ...BLANK, key: 1 + Math.max(-1, ...now.map((row) => row.key)) },
    ]);

  return (
    <FieldSet className="gap-2">
      <FieldLegend variant="label">{t("Workers")}</FieldLegend>
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">#</TableHead>
            <TableHead>{t("Name")}</TableHead>
            <TableHead>{t("Mobile")}</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={row.key}>
              <TableCell className="px-1">{index + 1}</TableCell>
              <TableCell className="px-1">
                <Input
                  name="workerName"
                  aria-label={`${t("Name")} ${index + 1}`}
                  defaultValue={row.name}
                  placeholder={t("e.g. Ali")}
                  maxLength={100}
                />
              </TableCell>
              <TableCell className="px-1">
                <Input
                  name="workerMobile"
                  type="tel"
                  className="font-mono"
                  aria-label={`${t("Mobile")} ${index + 1}`}
                  defaultValue={row.mobile}
                  placeholder="012-345 6789"
                  maxLength={30}
                />
              </TableCell>
              <TableCell className="px-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${t("Remove worker")} ${index + 1}`}
                  onClick={() =>
                    setRows((now) => now.filter((r) => r.key !== row.key))
                  }
                >
                  <X />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={add}
      >
        <Plus data-icon="inline-start" />
        {t("Add worker")}
      </Button>
    </FieldSet>
  );
}
