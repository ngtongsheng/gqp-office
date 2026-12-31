"use client";

import { ConfirmDeleteButton } from "./confirm-delete-button";
import { deleteCompany } from "./delete-customer-actions";

/** Delete for a company and everyone in it, for admins. */
export function DeleteCompanyButton({
  companyId,
  name,
  label,
  goTo,
  iconOnly,
}: {
  companyId: string;
  name: string;
  label?: string;
  goTo?: string;
  iconOnly?: boolean;
}) {
  return (
    <ConfirmDeleteButton
      label={label}
      confirmLabel={
        iconOnly ? "Yes, delete" : "Yes, delete company and its people"
      }
      iconOnly={iconOnly}
      confirmAriaLabel={`Yes, delete ${name} with its people, visits and calls`}
      done="Company deleted."
      action={() => deleteCompany(companyId)}
      goTo={goTo}
    />
  );
}
