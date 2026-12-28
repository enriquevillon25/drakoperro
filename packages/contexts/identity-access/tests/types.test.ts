import type {
  CurrentPrincipalQueryV1,
  FederatedFlowReferenceV1,
  IdentityAccessCommandsV1,
  LoginContinuationV1,
  PasswordSignInRequestV1,
  SessionViewV1,
  SignInResultV1,
} from '../src/contracts/index.js';
import type { CredentialAccountEvidence } from '../src/application/ports/authentication-provider.js';
import type { SessionAuthorityPort } from '../src/application/ports/session-authority.js';

// Pruebas de contratos únicamente: se compilan con noEmit y nunca ejecutan autenticación.
declare const commands: IdentityAccessCommandsV1;
declare const authority: SessionAuthorityPort;
declare const unverified: CredentialAccountEvidence;
declare const currentPrincipal: CurrentPrincipalQueryV1;

// @ts-expect-error Federación no solicita una contraseña local ni usa password como proveedor social.
void commands.beginFederatedSignIn('password');
// @ts-expect-error Una prueba de credenciales sin correo confirmado no es elegible para sesión.
void authority.createSession(unverified);
// @ts-expect-error El principal corriente no se resuelve aceptando un AccountId aportado por el cliente.
void currentPrincipal.resolveCurrentPrincipal({ accountId: 'client-controlled' });

const passwordCredentials: PasswordSignInRequestV1 = {
  email: 'example@example.invalid',
  password: 'ephemeral-input',
};
void passwordCredentials;
const flow: FederatedFlowReferenceV1 = { flowId: 'correlation-only', provider: 'google' };
void commands.completeFederatedSignIn(flow);

const emailContinuation: LoginContinuationV1 = {
  purpose: 'email-verification',
  continuationRef: 'not-an-application-session',
};
const verificationRequired: SignInResultV1 = {
  status: 'requires-email-verification',
  continuation: emailContinuation,
};
void verificationRequired;
// @ts-expect-error Un paso de verificación no es una sesión autenticada.
const authenticatedSession: SessionViewV1 = emailContinuation;
void authenticatedSession;

const session: SessionViewV1 = {
  accountId: 'account-reference',
  sessionRef: 'non-secret-management-reference',
  // @ts-expect-error El contrato de sesión de aplicación no admite correo sin verificar.
  emailVerified: false,
};
void session;

declare const authenticated: Extract<SignInResultV1, { status: 'authenticated' }>;
// @ts-expect-error Las respuestas compartidas no contienen contraseña ni credencial de sesión.
authenticated.session.password;
// @ts-expect-error AccountId y OwnerId tienen autoridades distintas; el login no entrega OwnerProfile.
authenticated.session.ownerId;
