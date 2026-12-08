const numbers = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const number = (value: number) => numbers.format(value);
export const crore = (value: number) => `₹${number(value)} Cr`;
export function dateLabel(value: string | null | undefined, year = false) {
  if (!value) return 'Not specified';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'Asia/Kolkata' }).format(new Date(`${value.slice(0, 10)}T12:00:00+05:30`));
}
