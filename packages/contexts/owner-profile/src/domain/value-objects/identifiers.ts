import { OwnerProfileError } from '../owner-profile-error.js';

declare const reference: unique symbol;
export type OwnerId = string & { readonly [reference]: 'OwnerId' };
export type AccountId = string & { readonly [reference]: 'AccountId' };

/** RN-OP-01. La unicidad se arbitra en persistencia. */
export function ownerId(value: string): OwnerId {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new OwnerProfileError('OWNER_ID_REQUIRED', 'Falta la identidad del propietario.');
  }
  return value as OwnerId;
}

export function accountId(value: string): AccountId {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new OwnerProfileError('ACCOUNT_ID_REQUIRED', 'Falta la referencia de cuenta.');
  }
  return value as AccountId;
}
