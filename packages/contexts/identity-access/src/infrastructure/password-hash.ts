import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const parameters = {
  cost: 2 ** 15,
  blockSize: 8,
  parallelization: 3,
  maxmem: 64 * 1024 * 1024,
};

export interface PasswordVerifier {
  readonly version: number;
  readonly salt: Buffer;
  readonly digest: Buffer;
}

/** Utilizable por aprovisionamiento confiable y por el futuro registro. */
export async function hashPassword(password: string): Promise<PasswordVerifier> {
  const salt = randomBytes(16);
  return { version: 1, salt, digest: await derive(password, salt) };
}

export function supportsPasswordVerifier(verifier: PasswordVerifier): boolean {
  return verifier.version === 1 && verifier.salt.length === 16 && verifier.digest.length === 32;
}

export async function matchesPassword(
  password: string,
  verifier: PasswordVerifier,
): Promise<boolean> {
  const computed = await derive(password, verifier.salt);
  return timingSafeEqual(computed, verifier.digest);
}

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, parameters, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}
