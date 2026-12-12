const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'long',
  timeStyle: 'short',
});

export function formatTicketPrice(price) {
  return inrFormatter.format(price);
}

export function formatEventDate(date) {
  return dateFormatter.format(new Date(date));
}
