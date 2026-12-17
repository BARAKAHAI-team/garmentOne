export function slugify(value: string) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 120)
    .replace(/^-|-$/g, '');
}
export const dateText = (date: string, withTime = false) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {}),
  }).format(new Date(date));
export const money = (price: number) =>
  new Intl.NumberFormat('en-IN', {
    currency: 'INR',
    style: 'currency',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price);
export const todayIST = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
export function safeNext(value: string | null) {
  if (
    !value ||
    !/^\/(?:admin(?:\/journal)?|journal|market-rates|$)(?:[/?#]|$)/.test(value) ||
    value.includes('\\')
  )
    return '/journal';
  return value;
}
