"use client";

import { ListChecks, ListPlus, Plus, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  type DeliveredEarlier,
  DO_PRODUCTS,
  DO_UNITS,
  type DoLine,
  deliveredEarlierText,
  doUnitForMofUnit,
} from "@/lib/domain/delivery-order";
import {
  doLineForMofProduct,
  earlierNotShown,
  isOverLeft,
  matchLinesToMof,
  mofItemName,
  mofRowUnit,
  type OrderedProduct,
  quantityLeft,
  remainingText,
} from "@/lib/domain/do-quantities";
import { useT } from "@/lib/i18n/language-context";
import { saveDoLines } from "./do-actions";

export type { OrderedProduct };

/** A product from the MOF: one quantity to type for this DO. */
type MofRow = {
  key: number;
  item: OrderedProduct;
  saved: DoLine | null;
  qty: string;
  covers: string;
};

/** An item that is not on the MOF, with all of a DO line's fields. */
type ExtraRow = {
  key: number;
  product: string;
  code: string;
  description: string;
  qty: string;
  unit: string;
  covers: string;
  batch: string;
};

type DoLinesDialogProps = {
  mofId: string;
  jobId: string;
  lines: DoLine[];
  /** What the MOF ordered: each product is a row of the form. */
  ordered: OrderedProduct[];
  earlier: DeliveredEarlier[];
};

const formatQty = (qty: number) => qty.toLocaleString("en-MY");

/** The items on a delivery's DO: how much of each MOF product goes on it, and any extra item. */
export function DoLinesDialog(props: DoLinesDialogProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const count = props.lines.length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <ListPlus data-icon="inline-start" />
          {t("DO items")}
          {count > 0 && ` (${count})`}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("Items on this DO")}</DialogTitle>
          <DialogDescription>
            {t(
              "Type how many go on this DO. Leave a product empty if it is not on this delivery.",
            )}
          </DialogDescription>
        </DialogHeader>
        <LinesForm {...props} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function LinesForm({
  mofId,
  jobId,
  lines,
  ordered,
  earlier,
  onSaved,
}: DoLinesDialogProps & { onSaved: () => void }) {
  const t = useT();
  const nextKey = useRef(0);
  const blankExtra = (): ExtraRow => ({
    key: nextKey.current++,
    product: DO_PRODUCTS[0],
    code: "",
    description: "",
    qty: "",
    unit: "Box",
    covers: "",
    batch: "",
  });
  const [mofRows, setMofRows] = useState<MofRow[]>(() =>
    matchLinesToMof(ordered, lines).matched.map((saved, index) => ({
      key: nextKey.current++,
      item: ordered[index] as OrderedProduct,
      saved,
      qty: saved ? String(saved.qty) : "",
      covers: saved?.covers ?? "",
    })),
  );
  const [extraRows, setExtraRows] = useState<ExtraRow[]>(() => {
    const extras = matchLinesToMof(ordered, lines).extras.map((line) => ({
      key: nextKey.current++,
      product: line.product,
      code: line.code ?? "",
      description: line.description ?? "",
      qty: String(line.qty),
      unit: line.unit,
      covers: line.covers ?? "",
      batch: line.batch ?? "",
    }));
    return extras.length === 0 && ordered.length === 0
      ? [blankExtra()]
      : extras;
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const changeMof = (key: number, fields: Partial<MofRow>) =>
    setMofRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...fields } : row)),
    );
  const changeExtra = (key: number, fields: Partial<ExtraRow>) =>
    setExtraRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...fields } : row)),
    );

  const fillRemaining = () =>
    setMofRows((current) =>
      current.map((row) => {
        const unit = mofRowUnit(row.item, row.saved);
        if (unit !== doUnitForMofUnit(row.item.unit)) return row;
        return { ...row, qty: remainingText(row.item, unit, earlier) };
      }),
    );

  const shown = mofRows.map((row) => ({
    item: mofItemName(row.item),
    unit: mofRowUnit(row.item, row.saved),
  }));
  const notShown = earlierNotShown(shown, earlier);

  function save() {
    const fromMof = mofRows.flatMap((row) => {
      const qty = Number(row.qty);
      if (!(qty > 0)) return [];
      const line = doLineForMofProduct(row.item, qty, row.saved);
      return [{ ...line, covers: row.covers }];
    });
    const extras = extraRows.map(({ key: _key, qty, ...row }) => ({
      ...row,
      qty: qty.trim() === "" ? 0 : Number(qty),
    }));
    startTransition(async () => {
      const result = await saveDoLines(mofId, jobId, [...fromMof, ...extras]);
      setError(result.error);
      if (!result.error) {
        toast.success(t("DO items saved."));
        onSaved();
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {mofRows.length > 0 && (
        <div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={fillRemaining}
          >
            <ListChecks data-icon="inline-start" />
            {t("Deliver all remaining")}
          </Button>
        </div>
      )}
      {/* The same columns as the printed DO, one line per item. */}
      <Table className="min-w-2xl">
        <TableHeader>
          <TableRow>
            <TableHead>#</TableHead>
            <TableHead>{t("Product")}</TableHead>
            <TableHead>{t("Item code")}</TableHead>
            <TableHead className="w-full">{t("Description")}</TableHead>
            <TableHead>{t("Unit")}</TableHead>
            <TableHead>{t("Qty")}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {mofRows.map((row, index) => {
            const unit = mofRowUnit(row.item, row.saved);
            const { earlier: delivered, left } = quantityLeft(
              row.item,
              unit,
              earlier,
            );
            // "Left" only means something in the unit the MOF was ordered in.
            const comparable = unit === doUnitForMofUnit(row.item.unit);
            return (
              <TableRow key={row.key} className="align-top">
                <TableCell className="pt-4">{index + 1}</TableCell>
                <TableCell className="pt-4">{row.item.product}</TableCell>
                <TableCell className="pt-4">{row.item.code}</TableCell>
                <TableCell>
                  <Textarea
                    rows={1}
                    className="min-h-9 min-w-40"
                    aria-label={`${t("Description")}: ${mofItemName(row.item)}`}
                    value={row.covers}
                    onChange={(event) =>
                      changeMof(row.key, { covers: event.target.value })
                    }
                    maxLength={200}
                  />
                </TableCell>
                <TableCell className="pt-4">{unit}</TableCell>
                <TableCell>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    className="w-24 font-mono"
                    aria-label={`${t("On this DO")}: ${mofItemName(row.item)}`}
                    value={row.qty}
                    onChange={(event) =>
                      changeMof(row.key, { qty: event.target.value })
                    }
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {comparable
                      ? `${t("Left")} ${formatQty(left)}`
                      : `${t("Ordered")} ${formatQty(row.item.qty)} ${row.item.unit} · ${t("Earlier DOs")} ${formatQty(delivered)} ${unit}`}
                  </p>
                  {comparable && isOverLeft(Number(row.qty), left) && (
                    <p className="text-xs whitespace-normal text-warn">
                      {t("More than what is left on the MOF.")}
                    </p>
                  )}
                </TableCell>
                <TableCell />
              </TableRow>
            );
          })}
          {extraRows.map((row, index) => (
            <TableRow key={row.key} className="align-top">
              <TableCell className="pt-4">
                {mofRows.length + index + 1}
              </TableCell>
              <TableCell>
                <Select
                  value={row.product}
                  onValueChange={(product) => changeExtra(row.key, { product })}
                >
                  <SelectTrigger aria-label={t("Product")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(DO_PRODUCTS as readonly string[]).includes(
                      row.product,
                    ) ? (
                      DO_PRODUCTS.map((product) => (
                        <SelectItem key={product} value={product}>
                          {product}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value={row.product}>{row.product}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <Input
                  className="w-32"
                  aria-label={t("Item code")}
                  value={row.code}
                  onChange={(event) =>
                    changeExtra(row.key, { code: event.target.value })
                  }
                  maxLength={40}
                />
              </TableCell>
              <TableCell>
                <Textarea
                  rows={1}
                  className="min-h-9 min-w-40"
                  aria-label={t("Description")}
                  value={row.description}
                  onChange={(event) =>
                    changeExtra(row.key, { description: event.target.value })
                  }
                  maxLength={200}
                />
                {/* Only lines saved with a second note still have this box. */}
                {row.covers && (
                  <Textarea
                    rows={1}
                    className="mt-1 min-h-9"
                    aria-label={t("Details")}
                    value={row.covers}
                    onChange={(event) =>
                      changeExtra(row.key, { covers: event.target.value })
                    }
                    maxLength={200}
                  />
                )}
              </TableCell>
              <TableCell>
                <Select
                  value={row.unit}
                  onValueChange={(unit) => changeExtra(row.key, { unit })}
                >
                  <SelectTrigger aria-label={t("Unit")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DO_UNITS.map((unit) => (
                      <SelectItem key={unit} value={unit}>
                        {unit}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  className="w-24 font-mono"
                  aria-label={t("Qty")}
                  value={row.qty}
                  onChange={(event) =>
                    changeExtra(row.key, { qty: event.target.value })
                  }
                />
              </TableCell>
              <TableCell>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("Remove line")}
                  onClick={() =>
                    setExtraRows((current) =>
                      current.filter((other) => other.key !== row.key),
                    )
                  }
                >
                  <X />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setExtraRows((current) => [...current, blankExtra()])}
        >
          <Plus data-icon="inline-start" />
          {t("Add line")}
        </Button>
      </div>
      {notShown.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {t("Delivered on earlier DOs:")} {deliveredEarlierText(notShown)}
        </p>
      )}
      {error && <FieldError>{error}</FieldError>}
      <Button type="button" onClick={save} disabled={pending}>
        {pending ? t("Saving...") : t("Save items")}
      </Button>
    </div>
  );
}
