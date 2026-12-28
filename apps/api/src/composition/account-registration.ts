import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { preparePasswordRegistration } from '@drako/identity-access/application';
import type {
  PasswordAccountRegistrationV1,
  RegistrationPolicyV1,
  RegisterPasswordAccountResultV1,
} from '@drako/identity-access/contracts';
import { hashPassword, insertPasswordRegistration } from '@drako/identity-access/infrastructure';
import { prepareOwnerRegistration } from '@drako/owner-profile/application';
import { PostgresOwnerRepository } from '@drako/owner-profile/infrastructure';

export interface AccountRegistrationConfiguration {
  readonly policy: RegistrationPolicyV1;
  readonly continuationLifetimeSeconds: number;
}

export type AccountRegistrationRequest = PasswordAccountRegistrationV1 &
  Readonly<{ firstName: string; lastName: string }>;

/** Coordinación del monolito: cada contexto valida y escribe sus propios datos. */
export class AccountRegistration {
  private hashesInProgress = 0;
  constructor(
    private readonly pool: Pool,
    private readonly configuration: AccountRegistrationConfiguration,
  ) {
    const { policy, continuationLifetimeSeconds } = configuration;
    if (
      !policy.termsVersion.trim() ||
      !policy.privacyVersion.trim() ||
      !Number.isInteger(continuationLifetimeSeconds) ||
      continuationLifetimeSeconds < 1 ||
      continuationLifetimeSeconds > 2_147_483_647
    ) {
      throw new Error(
        'El registro requiere versiones de documentos y duración de continuación explícitas.',
      );
    }
  }

  get policy(): RegistrationPolicyV1 {
    return { ...this.configuration.policy };
  }

  async register(request: AccountRegistrationRequest): Promise<RegisterPasswordAccountResultV1> {
    const prepared = preparePasswordRegistration(request, this.configuration.policy);
    if (prepared.status !== 'ready') return prepared;
    const accountId = randomUUID();
    const owner = prepareOwnerRegistration({
      accountId,
      ownerId: randomUUID(),
      firstName: request.firstName,
      lastName: request.lastName,
    });
    if (owner.status !== 'ready') return { status: 'invalid-input', field: 'owner-name' };
    if (this.hashesInProgress >= 4) return { status: 'unavailable' };
    this.hashesInProgress += 1;
    let committing = false;
    let client: PoolClient | undefined;
    let discard = false;
    try {
      const verifier = await hashPassword(prepared.registration.password);
      client = await this.pool.connect();
      await client.query('BEGIN');
      const continuationRef = await insertPasswordRegistration(
        client,
        accountId,
        prepared.registration,
        verifier,
        this.configuration.continuationLifetimeSeconds,
      );
      await new PostgresOwnerRepository(client).insertInitialProfile(owner.profile);
      committing = true;
      await client.query('COMMIT');
      return {
        status: 'requires-email-verification',
        continuation: { purpose: 'email-verification', continuationRef },
      };
    } catch (error: unknown) {
      discard = true;
      await client?.query('ROLLBACK').catch(() => undefined);
      if (
        !committing &&
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505' &&
        'constraint' in error &&
        error.constraint === 'password_credentials_email_key'
      )
        return { status: 'email-unavailable' };
      return { status: committing ? 'outcome-unknown' : 'unavailable' };
    } finally {
      client?.release(discard);
      this.hashesInProgress -= 1;
    }
  }
}
