"use client";

import { ConfirmDeleteButton } from "./confirm-delete-button";
import { deleteCustomer } from "./delete-customer-actions";

/** Delete for one customer, for admins. */
export function DeleteCustomerButton({
  contactId,
  name,
  goTo,
  iconOnly,
}: {
  contactId: string;
  name: string;
  goTo?: string;
  iconOnly?: boolean;
}) {
  return (
    <ConfirmDeleteButton
      confirmLabel={
        iconOnly ? "Yes, delete" : "Yes, delete with visits and calls"
      }
      iconOnly={iconOnly}
      confirmAriaLabel={`Yes, delete ${name} with their visits and calls`}
      done="Customer deleted."
      action={() => deleteCustomer(contactId)}
      goTo={goTo}
    />
  );
}
