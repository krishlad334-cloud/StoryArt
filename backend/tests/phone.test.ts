import { describe, expect, it } from 'vitest';
import {
  isPhoneIdentifier,
  isValidMobileNumber,
  maskEmailAddress,
  maskMobileNumber,
  normalizeMobileNumber,
} from '../src/utils/phone';

describe('Phone & Identity Utilities', () => {
  it('normalizes Indian local, zero-prefixed, formatted, and E.164 numbers consistently', () => {
    expect(normalizeMobileNumber('9810012345')).toBe('+919810012345');
    expect(normalizeMobileNumber('09810012345')).toBe('+919810012345');
    expect(normalizeMobileNumber('+91 98100-12345')).toBe('+919810012345');
    expect(normalizeMobileNumber('919810012345')).toBe('+919810012345');
    expect(normalizeMobileNumber('+44 7700 900077')).toBe('+447700900077');
  });

  it('distinguishes phone identifiers from email addresses and usernames', () => {
    expect(isPhoneIdentifier('+91 98100 12345')).toBe(true);
    expect(isPhoneIdentifier('9810012345')).toBe(true);
    expect(isPhoneIdentifier('collector@storyart.gallery')).toBe(false);
    expect(isPhoneIdentifier('curator.admin')).toBe(false);
    expect(isValidMobileNumber('9810012345')).toBe(true);
    expect(isValidMobileNumber('12345')).toBe(false);
  });

  it('masks emails and mobile numbers cleanly for OTP confirmation UI', () => {
    expect(maskEmailAddress('meera@storyart.gallery')).toBe('me***@storyart.gallery');
    expect(maskEmailAddress('a@storyart.gallery')).toBe('a***@storyart.gallery');
    expect(maskMobileNumber('+91 98100 12345')).toBe('+91 ******2345');
  });
});
