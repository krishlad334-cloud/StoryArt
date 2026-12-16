export const slugify = (input: string): string => {
  return input
    .toString()
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const stripDangerousStrings = (str: string): string => {
  return str
    .replace(/<\s*script[^>]*>.*?<\s*\/\s*script\s*>/gis, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '');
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
