export const entryStatuses = ['pending', 'approved', 'rejected', 'deleted'] as const;

const textFields = ['store_name', 'store_address', 'store_phone', 'payment_method', 'file_name'] as const;
const nullableTextFields = ['store_address', 'store_phone', 'payment_method', 'file_name'] as const;
const numericFields = ['subtotal', 'gst', 'hst', 'total', 'total_discounts'] as const;
const entryFields = [
  ...textFields,
  'date_of_purchase',
  ...numericFields,
  'line_items',
  'approved',
  'status',
] as const;

type EntryPayload = Record<string, unknown>;

export function toSqlParameter(value: unknown): string | number | boolean | null {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  throw new Error('Validated entry field cannot be used as a database parameter');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)) return false;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  if (!value.includes('T') && parsed.toISOString().slice(0, 10) !== value) return false;
  return true;
}

function isFiniteNumericValue(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));
}

function normalizeLineItems(value: unknown): unknown[] | null {
  const items = Array.isArray(value)
    ? value
    : isRecord(value) && Array.isArray(value.data)
      ? value.data
      : null;

  if (!items || !items.every(isRecord)) return null;

  for (const item of items) {
    if ('name' in item && typeof item.name !== 'string') return null;
    if ('included' in item && typeof item.included !== 'boolean') return null;
    for (const field of ['price', 'quantity', 'discount', 'net_price', 'tax_ght_hst']) {
      if (field in item && item[field] !== null && !isFiniteNumericValue(item[field])) return null;
    }
  }

  return items;
}

export function validateEntryPayload(
  value: unknown,
  options: { partial?: boolean } = {}
): { data?: EntryPayload; error?: string } {
  if (!isRecord(value)) return { error: 'Request body must be a JSON object' };

  const data: EntryPayload = {};
  for (const key of Object.keys(value)) {
    if (key === 'id' || key === 'created_at') continue;
    if (!entryFields.includes(key as (typeof entryFields)[number])) {
      return { error: `Unknown entry field: ${key}` };
    }
  }

  if (!options.partial && (typeof value.store_name !== 'string' || value.store_name.trim() === '')) {
    return { error: 'store_name is required' };
  }

  for (const field of textFields) {
    if (!(field in value)) continue;
    const fieldValue = value[field];
    if (fieldValue === null && nullableTextFields.includes(field as (typeof nullableTextFields)[number])) {
      data[field] = null;
    } else if (typeof fieldValue === 'string') {
      if (field === 'store_name' && fieldValue.trim() === '') return { error: 'store_name cannot be empty' };
      data[field] = fieldValue;
    } else {
      return { error: `${field} must be a string${nullableTextFields.includes(field as (typeof nullableTextFields)[number]) ? ' or null' : ''}` };
    }
  }

  if ('date_of_purchase' in value) {
    if (value.date_of_purchase === null) {
      data.date_of_purchase = null;
    } else if (typeof value.date_of_purchase === 'string' && isValidDate(value.date_of_purchase)) {
      data.date_of_purchase = value.date_of_purchase;
    } else {
      return { error: 'date_of_purchase must be a valid date string or null' };
    }
  }

  for (const field of numericFields) {
    if (!(field in value)) continue;
    if (value[field] === null) {
      data[field] = null;
      continue;
    }
    const numberValue = typeof value[field] === 'string' && value[field].trim() !== ''
      ? Number(value[field])
      : value[field];
    if (typeof numberValue !== 'number' || !Number.isFinite(numberValue)) {
      return { error: `${field} must be a finite number` };
    }
    data[field] = numberValue;
  }

  if ('line_items' in value) {
    if (value.line_items === null) {
      data.line_items = null;
    } else {
      const lineItems = normalizeLineItems(value.line_items);
      if (lineItems === null) return { error: 'line_items must be an array of objects or an object with a data array' };
      data.line_items = lineItems;
    }
  }

  if ('status' in value) {
    if (typeof value.status !== 'string' || !entryStatuses.includes(value.status as (typeof entryStatuses)[number])) {
      return { error: `status must be one of: ${entryStatuses.join(', ')}` };
    }
    data.status = value.status;
  }

  if ('approved' in value && typeof value.approved !== 'boolean') {
    return { error: 'approved must be a boolean' };
  }

  if ('status' in data && 'approved' in value && value.approved !== (data.status === 'approved')) {
    return { error: 'approved must match status' };
  }

  if ('status' in data) {
    data.approved = data.status === 'approved';
  } else if ('approved' in value) {
    data.approved = value.approved;
    data.status = value.approved ? 'approved' : 'pending';
  }

  if (!options.partial) {
    data.store_name = value.store_name;
    data.store_address = data.store_address ?? null;
    data.store_phone = data.store_phone ?? null;
    data.date_of_purchase = data.date_of_purchase ?? null;
    for (const field of numericFields) data[field] = data[field] ?? 0;
    data.payment_method = data.payment_method ?? null;
    data.line_items = data.line_items ?? null;
    data.file_name = data.file_name ?? null;
    data.status = data.status ?? 'pending';
    data.approved = data.approved ?? false;
  }

  return { data };
}
