import { createEmailVerification } from '@drako/identity-access/application';
import type { EmailVerificationDependencies } from '@drako/identity-access/application';
import type { EmailVerificationCommandsV1 } from '@drako/identity-access/contracts';
import {
  PostgresEmailVerification,
  PostgresEmailVerificationContinuations,
  PostgresPasswordCredentials,
} from '@drako/identity-access/infrastructure';
import type { Pool } from 'pg';
import type { WebAuthenticationConfiguration } from './web-authentication.js';

interface PostgresWebAuthenticationOptions {
  readonly origin: string;
  readonly lifetimeSeconds: number;
  readonly continuationLifetimeSeconds: number;
  readonly additionalOrigins?: readonly string[];
}

export function createPostgresWebAuthentication(
  pool: Pool,
  {
    origin,
    lifetimeSeconds,
    continuationLifetimeSeconds,
    additionalOrigins,
  }: PostgresWebAuthenticationOptions,
): WebAuthenticationConfiguration {
  return {
    origin,
    lifetimeSeconds,
    ...(additionalOrigins === undefined ? {} : { additionalOrigins }),
    credentials: new PostgresPasswordCredentials(pool),
    continuations: new PostgresEmailVerificationContinuations(pool, continuationLifetimeSeconds),
  };
}

export function createPostgresEmailVerification(
  pool: Pool,
  macKey: Uint8Array,
  delivery: EmailVerificationDependencies['delivery'],
): EmailVerificationCommandsV1 {
  return createEmailVerification({
    authority: new PostgresEmailVerification(pool, macKey),
    delivery,
  });
}
