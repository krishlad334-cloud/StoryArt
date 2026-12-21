/**
 * Phone number normalization, detection, and masking utilities.
 * Normalizes 10-digit Indian mobile numbers cleanly to E.164 (+91XXXXXXXXXX)
 * so registration checks and mobile+password login remain consistent across formats.
 */

export const normalizeMobileNumber = (raw: string): string => {
  const cleaned = String(raw || '').replace(/[^\d+]/g, '');
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (!digitsOnly) return '';

  // 10-digit Indian mobile number
  if (digitsOnly.length === 10) {
    return `+91${digitsOnly}`;
  }
  // Leading 0 followed by 10-digit local number (e.g. 09810012345)
  if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    return `+91${digitsOnly.slice(1)}`;
  }
  // 91 + 10-digit Indian number without '+'
  if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    return `+${digitsOnly}`;
  }

  return cleaned.startsWith('+') ? `+${digitsOnly}` : `+${digitsOnly}`;
};

export const isValidMobileNumber = (raw: string): boolean => {
  const digitsOnly = String(raw || '').replace(/\D/g, '');
  return digitsOnly.length >= 10 && digitsOnly.length <= 15;
};

export const isPhoneIdentifier = (raw: string): boolean => {
  const trimmed = String(raw || '').trim();
  if (!trimmed || trimmed.includes('@')) return false;
  if (!/^[\d+\s()-]+$/.test(trimmed)) return false;
  const digitsOnly = trimmed.replace(/\D/g, '');
  return digitsOnly.length >= 10 && digitsOnly.length <= 15;
};

export const maskEmailAddress = (email: string): string => {
  const [local = '', domain = ''] = String(email || '').trim().split('@');
  if (!domain) return email;
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
};

export const maskMobileNumber = (mobile: string): string => {
  const normalized = normalizeMobileNumber(mobile) || mobile.trim();
  if (normalized.length <= 4) return '****';
  const visiblePrefix = normalized.startsWith('+91') ? '+91 ' : '';
  const tail = normalized.slice(-4);
  return `${visiblePrefix}******${tail}`;
};
