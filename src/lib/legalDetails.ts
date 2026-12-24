/**
 * Facts the legal pages need from the officials. Leave a value null until it is
 * confirmed: the pages leave it out instead of showing a guess.
 */
type LegalDetails = {
  /** ISO date the Management Committee approved the pages. While null, both pages say they are drafts. */
  effectiveDate: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  /** The number on the group's registration certificate. */
  registrationNumber: string | null;
};

export const legalDetails: LegalDetails = {
  effectiveDate: null,
  contactEmail: null,
  contactPhone: null,
  registrationNumber: null,
};
