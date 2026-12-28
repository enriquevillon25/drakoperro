import { SmtpSecurityCodeDelivery } from './smtp-security-code-delivery.js';
import type { SmtpVerificationConfiguration } from './smtp-security-code-delivery.js';
export type { SmtpVerificationConfiguration } from './smtp-security-code-delivery.js';

export class SmtpEmailVerificationDelivery extends SmtpSecurityCodeDelivery {
  constructor(configuration: SmtpVerificationConfiguration) {
    super(configuration, 'email-verification');
  }
}

export class SmtpPasswordRecoveryDelivery extends SmtpSecurityCodeDelivery {
  constructor(configuration: SmtpVerificationConfiguration) {
    super(configuration, 'password-recovery');
  }
}
