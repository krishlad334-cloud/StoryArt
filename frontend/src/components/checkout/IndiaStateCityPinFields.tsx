'use client';

import React, { useMemo } from 'react';
import { GallerySelect, GallerySelectOption } from '@/components/ui/GallerySelect';
import { Input } from '@/components/ui/primitives';
import {
  getCitiesForState,
  INDIAN_STATES,
  isValidIndianPinCode,
  normalizeIndianCityName,
  normalizeIndianStateName,
  sanitizePinCodeInput,
} from '@/data/indiaLocations';

interface IndiaStateCityPinFieldsProps {
  state: string;
  city: string;
  postalCode: string;
  onChange: (patch: { state?: string; city?: string; postalCode?: string }) => void;
  stateAriaLabel?: string;
  cityAriaLabel?: string;
  pinPlaceholder?: string;
  pinAriaLabel?: string;
  showLabels?: boolean;
  className?: string;
}

const STATE_OPTIONS: GallerySelectOption[] = INDIAN_STATES.map((stateName) => ({
  value: stateName,
  label: stateName,
}));

/**
 * Shared cascading Indian State -> City dropdown pair with mandatory 6-digit PIN code input.
 */
export function IndiaStateCityPinFields({
  state,
  city,
  postalCode,
  onChange,
  stateAriaLabel = 'State *',
  cityAriaLabel = 'City *',
  pinPlaceholder = 'PIN Code *',
  pinAriaLabel = 'PIN Code *',
  showLabels = true,
  className = 'grid gap-3 sm:grid-cols-3',
}: IndiaStateCityPinFieldsProps) {
  const canonicalState = useMemo(() => normalizeIndianStateName(state), [state]);
  const stateKnown = useMemo(() => INDIAN_STATES.includes(canonicalState), [canonicalState]);

  const stateCities = useMemo(() => {
    if (!stateKnown) return [];
    return getCitiesForState(canonicalState);
  }, [canonicalState, stateKnown]);

  const normalizedCity = useMemo(
    () => (stateKnown ? normalizeIndianCityName(canonicalState, city) : city.trim()),
    [canonicalState, city, stateKnown]
  );

  const cityOptions = useMemo<GallerySelectOption[]>(() => {
    const list = stateCities.map((cityName) => ({
      value: cityName,
      label: cityName,
    }));
    // Preserve any existing saved city even if a historical address used a smaller locality name.
    if (
      normalizedCity &&
      stateKnown &&
      !stateCities.some((item) => item.toLowerCase() === normalizedCity.toLowerCase())
    ) {
      return [{ value: normalizedCity, label: normalizedCity }, ...list];
    }
    return list;
  }, [normalizedCity, stateCities, stateKnown]);

  const handleStateSelect = (nextState: string) => {
    const nextCanonical = normalizeIndianStateName(nextState);
    const nextCities = getCitiesForState(nextCanonical);
    const matchedCity = nextCities.find(
      (item) => item.toLowerCase() === city.trim().toLowerCase()
    );
    onChange({
      state: nextCanonical,
      city: matchedCity || '',
    });
  };

  const trimmedPin = postalCode.trim();
  const pinHasError = trimmedPin.length > 0 && !isValidIndianPinCode(trimmedPin);

  return (
    <div className={className}>
      <div>
        {showLabels && (
          <label className="mb-1 block text-xs font-medium text-brown">
            State / UT <span className="text-terracotta">*</span>
          </label>
        )}
        <GallerySelect
          required
          searchable
          value={stateKnown ? canonicalState : ''}
          onChange={handleStateSelect}
          options={STATE_OPTIONS}
          placeholder="Select State *"
          searchPlaceholder="Search state or UT..."
          ariaLabel={stateAriaLabel}
        />
      </div>

      <div>
        {showLabels && (
          <label className="mb-1 block text-xs font-medium text-brown">
            City <span className="text-terracotta">*</span>
          </label>
        )}
        <GallerySelect
          required
          searchable
          disabled={!stateKnown}
          value={stateKnown ? normalizedCity : ''}
          onChange={(nextCity) => onChange({ city: nextCity })}
          options={cityOptions}
          placeholder={stateKnown ? 'Select City *' : 'Select State first *'}
          searchPlaceholder={
            stateKnown ? `Search city in ${canonicalState}...` : 'Select a state first'
          }
          emptyMessage={
            stateKnown ? `No matching city in ${canonicalState}` : 'Choose a state first'
          }
          ariaLabel={cityAriaLabel}
        />
      </div>

      <div>
        {showLabels && (
          <label className="mb-1 block text-xs font-medium text-brown">
            PIN Code <span className="text-terracotta">*</span>
          </label>
        )}
        <Input
          required
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          pattern="[1-9][0-9]{5}"
          title="Enter a valid 6-digit Indian PIN code (e.g. 380001)"
          placeholder={pinPlaceholder}
          aria-label={pinAriaLabel}
          value={postalCode}
          onChange={(e) => onChange({ postalCode: sanitizePinCodeInput(e.target.value) })}
          className={pinHasError ? 'border-[#9E4747] focus-visible:border-[#9E4747]' : undefined}
        />
        {pinHasError && (
          <p className="mt-1 text-[11px] text-[#9E4747]">
            {trimmedPin.length < 6
              ? `Enter 6-digit mandatory PIN code (${trimmedPin.length}/6)`
              : 'PIN code must be 6 digits and cannot start with 0'}
          </p>
        )}
      </div>
    </div>
  );
}