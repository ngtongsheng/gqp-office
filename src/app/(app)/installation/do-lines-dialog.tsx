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
import { FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  type DeliveredEarlier,
  DO_PRODUCTS,
  DO_UNITS,
  type DoLine,
  deliveredEarlierText,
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
      current.map((row) => ({
        ...row,
        qty: remainingText(row.item, mofRowUnit(row.item, row.saved), earlier),
      })),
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
      {mofRows.map((row) => {
        const unit = mofRowUnit(row.item, row.saved);
        const { earlier: delivered, left } = quantityLeft(
          row.item,
          unit,
          earlier,
        );
        return (
          <div
            key={row.key}
            className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_auto_11rem] sm:items-center sm:gap-4"
          >
            <div className="min-w-0">
              <p className="font-medium">
                {row.item.code ? `${row.item.code} · ` : ""}
                {row.item.product}
              </p>
              <p className="font-mono text-xs tabular-nums text-muted-foreground">
                {t("Ordered")} {formatQty(row.item.qty)} {row.item.unit}
              </p>
            </div>
            <div className="font-mono text-xs tabular-nums text-muted-foreground sm:text-right">
              <p>
                {t("Earlier DOs")} {formatQty(delivered)} {unit}
              </p>
              <p>
                {t("Left")} {formatQty(left)} {unit}
              </p>
            </div>
            <div>
              <FieldLabel className="text-xs">{t("On this DO")}</FieldLabel>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="0"
                  step="any"
                  className="font-mono"
                  aria-label={`${t("On this DO")}: ${mofItemName(row.item)}`}
                  value={row.qty}
                  onChange={(event) =>
                    changeMof(row.key, { qty: event.target.value })
                  }
                />
                <span className="text-sm text-muted-foreground">{unit}</span>
              </div>
              {isOverLeft(Number(row.qty), left) && (
                <p className="mt-1 text-xs text-warn">
                  {t("More than what is left on the MOF.")}
                </p>
              )}
            </div>
            <div className="sm:col-span-3">
              <FieldLabel className="text-xs">{t("Details")}</FieldLabel>
              <Textarea
                rows={3}
                aria-label={`${t("Details")}: ${mofItemName(row.item)}`}
                value={row.covers}
                onChange={(event) =>
                  changeMof(row.key, { covers: event.target.value })
                }
                maxLength={200}
              />
            </div>
          </div>
        );
      })}
      {extraRows.length > 0 && (
        <p className="text-sm font-medium">
          {t("Other items (not on the MOF)")}
        </p>
      )}
      {extraRows.map((row) => (
        <div
          key={row.key}
          className="grid grid-cols-2 gap-2 rounded-lg border p-2 sm:grid-cols-12"
        >
          <div className="sm:col-span-3">
            <FieldLabel className="text-xs">{t("Product")}</FieldLabel>
            <Select
              value={row.product}
              onValueChange={(product) => changeExtra(row.key, { product })}
            >
              <SelectTrigger aria-label={t("Product")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(DO_PRODUCTS as readonly string[]).includes(row.product) ? (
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
          </div>
          <div className="sm:col-span-3">
            <FieldLabel className="text-xs">{t("Item code")}</FieldLabel>
            <Input
              value={row.code}
              onChange={(event) =>
                changeExtra(row.key, { code: event.target.value })
              }
              placeholder={t("e.g. CSC-01")}
              maxLength={40}
            />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel className="text-xs">{t("Qty")}</FieldLabel>
            <Input
              type="number"
              min="0"
              step="any"
              className="font-mono"
              value={row.qty}
              onChange={(event) =>
                changeExtra(row.key, { qty: event.target.value })
              }
            />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel className="text-xs">{t("Unit")}</FieldLabel>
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
          </div>
          <div className="col-span-2 flex items-end justify-end sm:col-span-2">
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
          </div>
          <div className="col-span-2 sm:col-span-12">
            <FieldLabel className="text-xs">{t("Description")}</FieldLabel>
            <Textarea
              rows={3}
              value={row.description}
              onChange={(event) =>
                changeExtra(row.key, { description: event.target.value })
              }
              placeholder={t("e.g. Grey 50x50")}
              maxLength={200}
            />
          </div>
          <div className="col-span-2 sm:col-span-12">
            <FieldLabel className="text-xs">{t("Details")}</FieldLabel>
            <Textarea
              rows={3}
              value={row.covers}
              onChange={(event) =>
                changeExtra(row.key, { covers: event.target.value })
              }
              maxLength={200}
            />
          </div>
        </div>
      ))}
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
