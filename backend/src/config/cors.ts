const productionFrontendOrigin = 'https://www.storyart.studio';
const productionApexOrigin = 'https://storyart.studio';
const legacyProductionOrigin = 'https://storyart-beta.vercel.app';
const storyArtVercelPreviewPattern = /^https:\/\/storyart(?:-[a-z0-9-]+)?\.vercel\.app$/i;
const storyArtCustomDomainPattern = /^https:\/\/(?:[a-z0-9-]+\.)?storyart\.studio$/i;

const stripTrailingSlash = (url: string): string => url.trim().replace(/\/+$/, '');

export const buildCorsOrigins = (
  configuredOrigins: string | undefined,
  frontendUrl: string,
  isProduction: boolean
): string[] => {
  const fallbackOrigins = isProduction
    ? [productionFrontendOrigin, productionApexOrigin, legacyProductionOrigin]
    : [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        productionFrontendOrigin,
        productionApexOrigin,
        legacyProductionOrigin,
      ];
  const configured = configuredOrigins
    ? configuredOrigins.split(',').map(stripTrailingSlash).filter(Boolean)
    : fallbackOrigins;

  return [
    ...configured,
    productionFrontendOrigin,
    productionApexOrigin,
    legacyProductionOrigin,
    frontendUrl,
  ].filter((origin, index, origins) => Boolean(origin) && origins.indexOf(origin) === index);
};

const isValidPrivateIpv4 = (hostname: string): boolean => {
  const octets = hostname.split('.');
  if (octets.length !== 4) return false;

  const values = octets.map(Number);
  if (values.some((value, index) => !/^\d{1,3}$/.test(octets[index]) || value > 255)) {
    return false;
  }

  return (
    values[0] === 10 ||
    (values[0] === 192 && values[1] === 168) ||
    (values[0] === 172 && values[1] >= 16 && values[1] <= 31)
  );
};

export const isAllowedCorsOrigin = (
  origin: string | undefined,
  allowedOrigins: string[],
  isProduction: boolean
): boolean => {
  if (!origin || allowedOrigins.includes(origin)) return true;

  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }

  if (url.origin !== origin) return false;

  const allowVercelPreviews = process.env.ALLOW_VERCEL_PREVIEW_ORIGINS !== 'false';
  if (
    url.protocol === 'https:' &&
    (storyArtCustomDomainPattern.test(origin) ||
      (allowVercelPreviews && storyArtVercelPreviewPattern.test(origin)))
  ) {
    return true;
  }

  if (isProduction) return false;
  if (!url.port) return false;

  const hostname = url.hostname.toLowerCase();
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    isValidPrivateIpv4(hostname)
  );
};
