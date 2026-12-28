import { requireRule } from '../domain-error.js';
import type { DogId, ShareId, ShareTokenDigest } from '../value-objects/identifiers.js';
import { Instant } from '../value-objects/sharing.js';
import type { AllowedSections, SharedSection } from '../value-objects/sharing.js';

/** Autoriza lectura; nunca contiene snapshots de salud ni el secreto del enlace. */
export class ProfileShare {
  private constructor(
    readonly id: ShareId,
    readonly dogId: DogId,
    readonly tokenDigest: ShareTokenDigest,
    readonly allowedSections: AllowedSections,
    readonly createdAt: Instant,
    readonly expiresAt: Instant,
    readonly revokedAt: Instant | null,
  ) {
    Object.freeze(this);
  }

  static create(
    input: Readonly<{
      id: ShareId;
      dogId: DogId;
      tokenDigest: ShareTokenDigest;
      allowedSections: AllowedSections;
      createdAt: Instant;
    }>,
  ): ProfileShare {
    const expiresAt = Instant.fromEpochMilliseconds(
      input.createdAt.epochMilliseconds + 24 * 60 * 60 * 1000,
    );
    return new ProfileShare(
      input.id,
      input.dogId,
      input.tokenDigest,
      input.allowedSections,
      input.createdAt,
      expiresAt,
      null,
    );
  }
  isExpired(now: Instant): boolean {
    return now.epochMilliseconds >= this.expiresAt.epochMilliseconds;
  }
  isActiveAt(now: Instant): boolean {
    return (
      this.revokedAt === null &&
      now.epochMilliseconds >= this.createdAt.epochMilliseconds &&
      !this.isExpired(now)
    );
  }
  canAccess(section: SharedSection, operation: 'read' | 'write', now: Instant): boolean {
    return operation === 'read' && this.isActiveAt(now) && this.allowedSections.contains(section);
  }
  revoke(now: Instant): ProfileShare {
    if (this.revokedAt !== null) return this;
    requireRule(
      now.epochMilliseconds >= this.createdAt.epochMilliseconds,
      'TECH_REVOCATION_BEFORE_CREATION',
      'Reloj de revocación anterior a creación.',
    );
    return new ProfileShare(
      this.id,
      this.dogId,
      this.tokenDigest,
      this.allowedSections,
      this.createdAt,
      this.expiresAt,
      now,
    );
  }
}
