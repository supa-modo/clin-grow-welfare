export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export function firstNameFromDisplayName(name: string | undefined): string {
  if (!name?.trim()) return 'Team';
  return name.trim().split(/\s+/)[0] ?? 'Team';
}

/** Loan ages in order, as the loan aging report names them. */
export const loanAgeBuckets = [
  { name: 'Current', label: 'Not yet due', barClassName: 'bg-primary-700' },
  { name: '1-30 days', label: '1 to 30 days late', barClassName: 'bg-amber-500' },
  { name: '31-60 days', label: '31 to 60 days late', barClassName: 'bg-orange-600' },
  { name: '61-90 days', label: '61 to 90 days late', barClassName: 'bg-red-600' },
  { name: '90+ days', label: 'Over 90 days late', barClassName: 'bg-red-800' },
];
