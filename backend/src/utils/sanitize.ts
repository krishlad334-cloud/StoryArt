export const slugify = (input: string): string => {
  return input
    .toString()
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const escapeHtml = (input: unknown): string => {
  const str = String(input ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

export const sanitizeSearchTerm = (raw: unknown, maxLength = 80): string => {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLength);
};

const stripDangerousStrings = (str: string): string => {
  let current = str;
  for (let i = 0; i < 5; i += 1) {
    const next = current
      .replace(/<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
      .replace(/<\s*\/?\s*(script|iframe|object|embed|svg|meta|link|base)\b[^>]*>/gi, '')
      .replace(/(?:javascript|vbscript):/gi, '')
      .replace(/data:\s*text\/html/gi, '')
      .replace(/\bon[a-z]+\s*=/gi, '');
    if (next === current) break;
    current = next;
  }
  return current;
};

export const sanitizeObject = <T>(input: T): T => {
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') {
    return stripDangerousStrings(input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeObject(item)) as unknown as T;
  }
  if (typeof input === 'object' && !(input instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      out[key] = sanitizeObject(val);
    }
    return out as T;
  }
  return input;
};
