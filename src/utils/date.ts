const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
});

const dateOnlyFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric'
});

function parseValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDateTime(value: string | Date | null | undefined, fallback = '-'): string {
  const parsed = parseValidDate(value);
  return parsed ? dateTimeFormatter.format(parsed) : fallback;
}

export function formatDateOnly(value: string | Date | null | undefined, fallback = '-'): string {
  const parsed = parseValidDate(value);
  return parsed ? dateOnlyFormatter.format(parsed) : fallback;
}

export function toDateInputValue(value: string | Date | null | undefined): string {
  const parsed = parseValidDate(value);
  if (!parsed) {
    return '';
  }
  return parsed.toISOString().slice(0, 10);
}
