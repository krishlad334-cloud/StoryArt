export type DevicePerformanceTier = 'lite' | 'standard' | 'ultra';

interface NetworkInfoLike {
  saveData?: boolean;
  effectiveType?: string;
}

interface NavigatorHardwareLike extends Navigator {
  deviceMemory?: number;
  connection?: NetworkInfoLike;
}

/**
 * Classify runtime device hardware cleanly into 'lite' (<= 4GB RAM / <= 4 cores / save-data),
 * 'standard' (6-8GB RAM), or 'ultra' (12GB+ RAM & high-core desktop/flagship devices).
 */
export function detectDevicePerformanceTier(): DevicePerformanceTier {
  if (typeof navigator === 'undefined') return 'standard';
  const nav = navigator as NavigatorHardwareLike;
  if (nav.connection?.saveData) return 'lite';

  const memoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;

  if (
    (memoryGb !== undefined && memoryGb <= 4) ||
    (cores !== undefined && cores <= 4) ||
    nav.connection?.effectiveType === '2g' ||
    nav.connection?.effectiveType === 'slow-2g'
  ) {
    return 'lite';
  }

  if ((memoryGb !== undefined && memoryGb >= 8) || (cores !== undefined && cores >= 8)) {
    return 'ultra';
  }

  return 'standard';
}
