import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createDogAccessForOwner } from '@drako/dog-profile/application';
import { PostgresDogStore } from '@drako/dog-profile/infrastructure';
import type {
  DogNameCommandsV1,
  DogProfileQueriesV1,
  DogRegistrationCommandsV1,
} from '@drako/dog-profile/contracts';
import { createCurrentSessionApplication } from '@drako/identity-access/application';
import type { CurrentSessionAuthority } from '@drako/identity-access/application';
import type {
  CurrentPrincipalQueryV1,
  CurrentSessionResultV1,
  EmailVerificationCommandsV1,
  PasswordSignInRequestV1,
  SignInResultV1,
  SignOutResultV1,
  PasswordRecoveryCommandsV1,
} from '@drako/identity-access/contracts';
import {
  createOwnerNameCommands,
  createOwnerProfileQueries,
} from '@drako/owner-profile/application';
import { PostgresOwnerRepository } from '@drako/owner-profile/infrastructure';
import type { Pool } from 'pg';
import { WebAuthentication } from './web-authentication.js';
import type { WebAuthenticationConfiguration } from './web-authentication.js';
import { AccountRegistration } from './account-registration.js';
import type { AccountRegistrationConfiguration } from './account-registration.js';

export const API_BACKEND = Symbol('drako.api');

export type DogAccess =
  | Readonly<{
      status: 'allowed';
      dogs: DogProfileQueriesV1 & DogRegistrationCommandsV1 & DogNameCommandsV1;
    }>
  | Readonly<{ status: 'anonymous' | 'profile-missing' | 'association-conflict' | 'unavailable' }>;

export interface ApiConfiguration {
  readonly pool?: Pool;
  readonly identityForRequest?: (request: IncomingMessage) => CurrentPrincipalQueryV1;
  readonly sessionAuthorityForRequest?: (request: IncomingMessage) => CurrentSessionAuthority;
  readonly webAuthentication?: WebAuthenticationConfiguration;
  readonly emailVerification?: EmailVerificationCommandsV1;
  readonly today?: () => string;
  readonly registration?: AccountRegistrationConfiguration;
  readonly passwordRecovery?: PasswordRecoveryCommandsV1;
}

export class ApiBackend {
  private readonly store: PostgresDogStore | undefined;
  private readonly owners: PostgresOwnerRepository | undefined;
  private readonly webAuthentication: WebAuthentication | undefined;
  private readonly registration: AccountRegistration | undefined;

  constructor(private readonly configuration: ApiConfiguration) {
    const { pool, webAuthentication } = configuration;
    if (webAuthentication && !pool) throw new Error('La autenticación web requiere PostgreSQL.');
    if (configuration.emailVerification && !webAuthentication) {
      throw new Error('La verificación de correo requiere la configuración web de autenticación.');
    }
    this.store = pool && new PostgresDogStore(pool);
    this.owners = pool && new PostgresOwnerRepository(pool);
    this.webAuthentication =
      pool && webAuthentication && new WebAuthentication(pool, webAuthentication);
    if (
      configuration.registration &&
      (!pool || !webAuthentication || !configuration.emailVerification)
    ) {
      throw new Error(
        'El registro requiere PostgreSQL, autenticación web y verificación de correo.',
      );
    }
    if (configuration.passwordRecovery && (!pool || !webAuthentication)) {
      throw new Error('La recuperación requiere PostgreSQL y autenticación web.');
    }
    this.registration =
      pool &&
      configuration.registration &&
      new AccountRegistration(pool, configuration.registration);
  }

  registrationCommands(): AccountRegistration | undefined {
    return this.registration;
  }
  passwordRecoveryCommands(): PasswordRecoveryCommandsV1 | undefined {
    return this.configuration.passwordRecovery;
  }

  async isDatabaseReady(): Promise<boolean> {
    const { pool } = this.configuration;
    if (pool === undefined) return false;
    try {
      await pool.query(
        `SELECT owner_id FROM owner_profile.profiles LIMIT 0;
         SELECT owner_id FROM dog_profile.collections LIMIT 0;
         SELECT dog_id, revision FROM dog_profile.dogs LIMIT 0;
         SELECT dog_id FROM dog_profile.registrations LIMIT 0;
         SELECT account_id FROM identity_access.session_accounts LIMIT 0;
         SELECT session_ref FROM identity_access.sessions LIMIT 0;
         SELECT account_id, credential_revision FROM identity_access.password_credentials LIMIT 0;
         SELECT credential_digest FROM identity_access.email_verification_continuations LIMIT 0;
         SELECT challenge_ref FROM identity_access.email_verification_codes LIMIT 0;
         SELECT account_id FROM identity_access.registration_consents LIMIT 0;
         SELECT challenge_ref FROM identity_access.password_recovery_codes LIMIT 0;
         SELECT credential_digest FROM identity_access.password_recovery_continuations LIMIT 0;
         SELECT credential_digest FROM identity_access.password_reset_grants LIMIT 0`,
      );
      return true;
    } catch {
      return false;
    }
  }

  async restoreSession(request: IncomingMessage): Promise<CurrentSessionResultV1> {
    const application = this.sessionsForRequest(request);
    return application ? application.restoreSession() : { status: 'unavailable' };
  }

  permitsWebRequest(request: IncomingMessage): boolean {
    return this.webAuthentication?.permitsRequest(request) ?? true;
  }

  verificationCommands(): EmailVerificationCommandsV1 | undefined {
    return this.configuration.emailVerification;
  }

  async signInWithPassword(
    request: IncomingMessage,
    response: ServerResponse,
    input: PasswordSignInRequestV1,
  ): Promise<SignInResultV1> {
    return this.webAuthentication
      ? this.webAuthentication.signIn(request, response, input)
      : { status: 'unavailable' };
  }

  async signOut(request: IncomingMessage, response: ServerResponse): Promise<SignOutResultV1> {
    return this.webAuthentication
      ? this.webAuthentication.signOut(request, response)
      : { status: 'unavailable' };
  }

  ownerProfileForRequest(request: IncomingMessage) {
    if (!this.owners) return null;
    const { identityForRequest } = this.configuration;
    const identity = this.sessionsForRequest(request) ?? identityForRequest?.(request);
    if (!identity) return null;
    const dependencies = { identity, repository: this.owners };
    return { ...createOwnerProfileQueries(dependencies), ...createOwnerNameCommands(dependencies) };
  }

  async resolveDogs(request: IncomingMessage): Promise<DogAccess> {
    const { today } = this.configuration;
    if (this.store === undefined || !today) return { status: 'unavailable' };
    const owners = this.ownerProfileForRequest(request);
    if (!owners) return { status: 'unavailable' };
    const resolved = await owners.resolveCurrentOwner();
    if (resolved.status !== 'resolved') return resolved;
    return {
      status: 'allowed',
      dogs: createDogAccessForOwner({
        principal: { accountId: resolved.owner.accountId },
        ownerRef: resolved.owner.ownerId,
        store: this.store,
        newDogRef: randomUUID,
        today,
      }),
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.configuration.pool?.end();
  }

  private sessionsForRequest(request: IncomingMessage) {
    if (this.webAuthentication) return this.webAuthentication.currentSession(request);
    const authority = this.configuration.sessionAuthorityForRequest?.(request);
    return authority && createCurrentSessionApplication(authority);
  }
}
