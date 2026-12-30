import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PAYMENT_FILTER_LABEL,
  PAYMENT_FILTERS,
  type PaymentFilter,
} from "./payment-filter";

export function PaymentSelect({
  value,
  allValue,
}: {
  value: PaymentFilter | undefined;
  /** What the form sends for no payment filter. */
  allValue: string;
}) {
  return (
    <Select name="pay" defaultValue={value ?? allValue}>
      <SelectTrigger aria-label="Payment" className="w-52">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={allValue}>All payments</SelectItem>
        {PAYMENT_FILTERS.map((option) => (
          <SelectItem key={option} value={option}>
            {PAYMENT_FILTER_LABEL[option]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
