import { describe, expect, it } from 'vitest';
import {
  getCitiesForState,
  INDIA_STATE_CITIES,
  INDIAN_STATES,
  isValidIndianPinCode,
  normalizeIndianCityName,
  normalizeIndianStateName,
  sanitizePinCodeInput,
} from '@/data/indiaLocations';

describe('indiaLocations dataset and helpers', () => {
  it('contains all 36 Indian States and Union Territories', () => {
    expect(INDIAN_STATES).toHaveLength(36);
    expect(INDIAN_STATES).toContain('Gujarat');
    expect(INDIAN_STATES).toContain('Maharashtra');
    expect(INDIAN_STATES).toContain('Delhi');
    expect(INDIAN_STATES).toContain('Ladakh');
    expect(INDIAN_STATES).toContain('Telangana');
    expect(INDIAN_STATES).toContain('Dadra and Nagar Haveli and Daman and Diu');
    expect(Object.keys(INDIA_STATE_CITIES)).toHaveLength(36);
  });

  it('returns comprehensive cities specific to the selected state (Gujarat vs Maharashtra)', () => {
    const gujaratCities = getCitiesForState('Gujarat');
    expect(gujaratCities.length).toBeGreaterThan(250);
    expect(gujaratCities).toEqual(
      expect.arrayContaining([
        'Ahmedabad',
        'Surat',
        'Vadodara',
        'Rajkot',
        'Bhavnagar',
        'Jamnagar',
        'Junagadh',
        'Gandhinagar',
        'Anand',
        'Vapi',
        'Navsari',
        'Bharuch',
        'Bhuj',
        'Morbi',
        'Gandhidham',
        'Mehsana',
        'Porbandar',
      ])
    );
    expect(gujaratCities).not.toContain('Mumbai');
    expect(gujaratCities).not.toContain('Bengaluru');

    const maharashtraCities = getCitiesForState('Maharashtra');
    expect(maharashtraCities).toEqual(expect.arrayContaining(['Mumbai', 'Pune', 'Nagpur', 'Nashik']));
    expect(maharashtraCities).not.toContain('Ahmedabad');
  });

  it('ensures every state and UT has at least one city/locality', () => {
    for (const state of INDIAN_STATES) {
      const cities = getCitiesForState(state);
      expect(cities.length, `Expected cities for ${state}`).toBeGreaterThan(0);
    }
  });

  it('normalizes legacy aliases and case-insensitive state & city names', () => {
    expect(normalizeIndianStateName('gujarat')).toBe('Gujarat');
    expect(normalizeIndianStateName('New Delhi')).toBe('Delhi');
    expect(normalizeIndianStateName('Orissa')).toBe('Odisha');
    expect(normalizeIndianStateName('Pondicherry')).toBe('Puducherry');
    expect(normalizeIndianCityName('gujarat', 'surat')).toBe('Surat');
    expect(normalizeIndianCityName('Maharashtra', 'mumbai')).toBe('Mumbai');
  });

  it('sanitizes and strictly validates mandatory 6-digit Indian PIN codes', () => {
    expect(sanitizePinCodeInput('38a00-0199')).toBe('380001');
    expect(isValidIndianPinCode('380001')).toBe(true);
    expect(isValidIndianPinCode('400050')).toBe(true);
    expect(isValidIndianPinCode('')).toBe(false);
    expect(isValidIndianPinCode('3800')).toBe(false);
    expect(isValidIndianPinCode('080001')).toBe(false);
    expect(isValidIndianPinCode('38000a')).toBe(false);
  });
});
