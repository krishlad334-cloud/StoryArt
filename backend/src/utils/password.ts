import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const SCRYPT_PREFIX = 'scrypt$';
const SCRYPT_KEY_BYTES = 64;
const SCRYPT_OPTIONS: crypto.ScryptOptions = {
  N: 16384,
  r: 8,
  p: 1,
  maxmem: 32 * 1024 * 1024,
};

const deriveScryptKey = (password: string, saltHex: string): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      Buffer.from(saltHex, 'hex'),
      SCRYPT_KEY_BYTES,
      SCRYPT_OPTIONS,
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      }
    );
  });

/**
 * Hash passwords using Node's native OpenSSL C++ scrypt (off the JS event loop, ~20ms vs ~600ms pure-JS bcrypt)
 * so login/registration stay sub-second on shared/constrained server CPUs.
 */
export const hashPassword = async (password: string): Promise<string> => {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const derived = await deriveScryptKey(password, saltHex);
  return `${SCRYPT_PREFIX}${saltHex}$${derived.toString('hex')}`;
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
    if (parts.length !== 3 || !parts[1] || !parts[2]) {
      return { valid: false, needsRehash: false };
    }
    try {
      const expected = Buffer.from(parts[2], 'hex');
      const actual = await deriveScryptKey(password, parts[1]);
      if (actual.length !== expected.length) {
        return { valid: false, needsRehash: false };
      }
      return { valid: crypto.timingSafeEqual(actual, expected), needsRehash: false };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  const valid = await bcrypt.compare(password, storedHash);
  return { valid, needsRehash: valid };
};
