import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const SCRYPT_PREFIX = 'scrypt$';
const SCRYPT_KEY_BYTES = 64;
const LEGACY_SCRYPT_OPTIONS: crypto.ScryptOptions = {
  N: 16384,
  r: 8,
  p: 1,
  maxmem: 32 * 1024 * 1024,
};
const FAST_SCRYPT_N = 8192;
const FAST_SCRYPT_OPTIONS: crypto.ScryptOptions = {
  N: FAST_SCRYPT_N,
  r: 8,
  p: 1,
  maxmem: 16 * 1024 * 1024,
};

const deriveScryptKey = (
  password: string,
  saltHex: string,
  options: crypto.ScryptOptions
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      Buffer.from(saltHex, 'hex'),
      SCRYPT_KEY_BYTES,
      options,
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      }
    );
  });

/**
 * Hash passwords using Node's native OpenSSL C++ scrypt (N=8192, r=8, p=1)
 * for fast sub-second auth on constrained CPUs while preserving verification
 * compatibility with N=16384 scrypt and legacy bcrypt hashes.
 */
export const hashPassword = async (password: string): Promise<string> => {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const derived = await deriveScryptKey(password, saltHex, FAST_SCRYPT_OPTIONS);
  return `${SCRYPT_PREFIX}${FAST_SCRYPT_N}$${saltHex}$${derived.toString('hex')}`;
};

export const verifyPassword = async (
  password: string,
  storedHash?: string
): Promise<{ valid: boolean; needsRehash: boolean }> => {
  if (!storedHash || !password) {
    return { valid: false, needsRehash: false };
  }

  if (storedHash.startsWith(SCRYPT_PREFIX)) {
    const parts = storedHash.split('$');
    const isParameterized = parts.length === 4;
    const costN = isParameterized ? Number(parts[1]) : 16384;
    const saltHex = isParameterized ? parts[2] : parts[1];
    const hashHex = isParameterized ? parts[3] : parts[2];
    if (!saltHex || !hashHex || !Number.isFinite(costN) || costN < 1024 || costN > 65536) {
      return { valid: false, needsRehash: false };
    }
    const opts: crypto.ScryptOptions =
      costN === FAST_SCRYPT_N
        ? FAST_SCRYPT_OPTIONS
        : costN === 16384
          ? LEGACY_SCRYPT_OPTIONS
          : { N: costN, r: 8, p: 1, maxmem: Math.max(16, (costN / 512) * 2) * 1024 * 1024 };
    try {
      const expected = Buffer.from(hashHex, 'hex');
      const actual = await deriveScryptKey(password, saltHex, opts);
      if (actual.length !== expected.length) {
        return { valid: false, needsRehash: false };
      }
      const valid = crypto.timingSafeEqual(actual, expected);
      return { valid, needsRehash: valid && costN !== FAST_SCRYPT_N };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  const valid = await bcrypt.compare(password, storedHash);
  return { valid, needsRehash: valid };
};
