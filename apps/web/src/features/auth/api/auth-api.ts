import { z } from 'zod';
import type {
  CurrentSessionResultV1,
  SignInResultV1,
  SignOutResultV1,
  PasswordSignInRequestV1,
  RegistrationPolicyV1,
  PasswordAccountRegistrationV1,
  RegisterPasswordAccountResultV1,
  RequestEmailVerificationCodeResultV1,
  ConfirmEmailVerificationCodeResultV1,
  RequestPasswordRecoveryResultV1,
  ConfirmPasswordRecoveryResultV1,
  ResetPasswordResultV1,
} from '@drako/identity-access/contracts';
import type { HttpClient, HttpRequestOptions } from '../../../shared/api/http-client.js';

const session = z.object({
  accountId: z.string().min(1),
  sessionRef: z.string().min(1),
  emailVerified: z.literal(true),
});
const verificationContinuation = z.object({
  purpose: z.literal('email-verification'),
  continuationRef: z.string().min(1),
});
const currentSession = z.union([
  z.object({ status: z.literal('authenticated'), session }),
  z.object({ status: z.enum(['anonymous', 'unavailable']) }),
]);
const signIn = z.union([
  z.object({ status: z.literal('authenticated'), session }),
  z.object({
    status: z.literal('requires-email-verification'),
    continuation: verificationContinuation,
  }),
  z.object({
    status: z.literal('requires-original-method'),
    method: z.enum(['password', 'google', 'apple']),
    continuation: z.object({ purpose: z.literal('original-method'), continuationRef: z.string() }),
  }),
  z.object({ status: z.enum(['rejected', 'cancelled', 'unavailable']) }),
]);
const registration = z.union([
  z.object({
    status: z.literal('requires-email-verification'),
    continuation: verificationContinuation,
  }),
  z.object({
    status: z.literal('invalid-input'),
    field: z.enum(['email', 'password', 'consent', 'owner-name']),
  }),
  z.object({ status: z.enum(['email-unavailable', 'unavailable', 'outcome-unknown']) }),
]);
const verificationIssue = z.union([
  z.object({
    status: z.literal('requested'),
    challengeRef: z.string().min(1),
    expiresAt: z.iso.datetime(),
  }),
  z.object({ status: z.enum(['cooldown', 'invalid-input', 'rejected', 'unavailable']) }),
]);
const verificationConfirm = z.union([
  z.object({ status: z.literal('incorrect'), attemptsRemaining: z.number().int().nonnegative() }),
  z.object({
    status: z.enum([
      'verified',
      'expired',
      'attempts-exhausted',
      'invalid-input',
      'rejected',
      'unavailable',
    ]),
  }),
]);
const recoveryIssue = z.union([
  z.object({ status: z.literal('accepted'), recoveryRef: z.string().min(1) }),
  z.object({ status: z.enum(['invalid-input', 'unavailable']) }),
]);
const recoveryConfirm = z.union([
  z.object({
    status: z.literal('reset-authorized'),
    resetRef: z.string().min(1),
    expiresAt: z.iso.datetime(),
  }),
  z.object({ status: z.literal('incorrect'), attemptsRemaining: z.number().int().nonnegative() }),
  z.object({
    status: z.enum(['invalid-input', 'rejected', 'expired', 'attempts-exhausted', 'unavailable']),
  }),
]);

export interface AuthApi {
  restore(signal?: AbortSignal): Promise<CurrentSessionResultV1>;
  signIn(input: PasswordSignInRequestV1): Promise<SignInResultV1>;
  signOut(): Promise<SignOutResultV1>;
}

export function createAuthApi(http: HttpClient) {
  const request = <T>(path: string, schema: z.ZodType<T>, options: HttpRequestOptions = {}) =>
    http.request(path, (input) => schema.parse(input), { ...options, acceptErrorResponse: true });
  return {
    restore: (signal?: AbortSignal): Promise<CurrentSessionResultV1> =>
      request('/api/v1/auth/session', currentSession, signal ? { signal } : {}),
    signIn: (input: PasswordSignInRequestV1): Promise<SignInResultV1> =>
      request('/api/v1/auth/password', signIn, { method: 'POST', body: input }),
    signOut: (): Promise<SignOutResultV1> =>
      request(
        '/api/v1/auth/sign-out',
        z.object({ status: z.enum(['signed-out', 'unavailable']) }),
        { method: 'POST' },
      ),
    registrationPolicy: (signal: AbortSignal): Promise<RegistrationPolicyV1> =>
      request(
        '/api/v1/auth/registration-policy',
        z.object({ termsVersion: z.string().min(1), privacyVersion: z.string().min(1) }),
        { signal },
      ),
    register: (
      input: PasswordAccountRegistrationV1 & Readonly<{ firstName: string; lastName: string }>,
    ): Promise<RegisterPasswordAccountResultV1> =>
      request('/api/v1/auth/register', registration, { method: 'POST', body: input }),
    requestVerification: (continuationRef: string): Promise<RequestEmailVerificationCodeResultV1> =>
      request('/api/v1/auth/email-verification/code', verificationIssue, {
        method: 'POST',
        body: { continuationRef },
      }),
    confirmVerification: (
      body: Readonly<{ continuationRef: string; challengeRef: string; code: string }>,
    ): Promise<ConfirmEmailVerificationCodeResultV1> =>
      request('/api/v1/auth/email-verification/confirm', verificationConfirm, {
        method: 'POST',
        body,
      }),
    requestRecovery: (email: string): Promise<RequestPasswordRecoveryResultV1> =>
      request('/api/v1/auth/password-recovery/code', recoveryIssue, {
        method: 'POST',
        body: { email },
      }),
    confirmRecovery: (
      recoveryRef: string,
      code: string,
    ): Promise<ConfirmPasswordRecoveryResultV1> =>
      request('/api/v1/auth/password-recovery/confirm', recoveryConfirm, {
        method: 'POST',
        body: { recoveryRef, code },
      }),
    resetPassword: (resetRef: string, newPassword: string): Promise<ResetPasswordResultV1> =>
      request(
        '/api/v1/auth/password-recovery/reset',
        z.object({
          status: z.enum([
            'password-reset',
            'invalid-input',
            'invalid-password',
            'rejected',
            'expired',
            'unavailable',
            'outcome-unknown',
          ]),
        }),
        { method: 'POST', body: { resetRef, newPassword } },
      ),
  };
}

export type WebAuthApi = ReturnType<typeof createAuthApi>;
