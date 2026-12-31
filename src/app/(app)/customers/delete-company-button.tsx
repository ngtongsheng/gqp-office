"use client";

import { ConfirmDeleteButton } from "./confirm-delete-button";
import { deleteCompany } from "./delete-customer-actions";

/** Delete for a company and everyone in it, for admins. */
export function DeleteCompanyButton({
  companyId,
  name,
  label,
  goTo,
}: {
  companyId: string;
  name: string;
  label?: string;
  goTo?: string;
}) {
  return (
    <ConfirmDeleteButton
      label={label}
      confirmLabel="Yes, delete company and its people"
      confirmAriaLabel={`Yes, delete ${name} with its people, visits and calls`}
      done="Company deleted."
      action={() => deleteCompany(companyId)}
      goTo={goTo}
    />
  );
}
