export class OwnerProfileError extends Error {
  constructor(
    readonly code:
      | 'OWNER_ID_REQUIRED'
      | 'ACCOUNT_ID_REQUIRED'
      | 'OWNER_NAME_REQUIRED'
      | 'COUNTRY_REFERENCE_REQUIRED',
    message: string,
  ) {
    super(message);
  }
}
