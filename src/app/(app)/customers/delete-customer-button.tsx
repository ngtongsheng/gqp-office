"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteCustomer } from "./delete-customer-actions";

/** Delete for one customer, for admins. Asks before it deletes. */
export function DeleteCustomerButton({
  contactId,
  name,
  goTo,
}: {
  contactId: string;
  name: string;
  /** Where to go once they are gone, when this screen would have nothing left to show. */
  goTo?: string;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await deleteCustomer(contactId);
      if (result.error) {
        toast.error(result.error);
        setAsking(false);
        return;
      }
      toast.success("Customer deleted.");
      if (goTo) router.replace(goTo);
    });
  }

  if (!asking) {
    return (
      <Button
        variant="ghost"
        className="text-bad"
        onClick={() => setAsking(true)}
      >
        <Trash2 data-icon="inline-start" />
        Delete
      </Button>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        aria-label={`Yes, delete ${name} with their visits and calls`}
        onClick={remove}
      >
        {pending ? "Deleting..." : "Yes, delete with visits and calls"}
      </Button>
      <Button size="sm" variant="outline" onClick={() => setAsking(false)}>
        Keep
      </Button>
    </span>
  );
}
