import type { AuthenticatedPrincipalReference } from './access.js';
import type { DogBreedSelectionV1 } from './profile.js';

/** Puerto público de comandos. La autorización definitiva se ejecuta en el sistema de confianza. */
export interface RenameDogRequestV1 {
  readonly dogId: string;
  readonly name: string;
  readonly expectedRevision: number;
}
export interface RenameDogCommandV1 extends RenameDogRequestV1 {
  readonly principal: AuthenticatedPrincipalReference;
}
export type RenameDogResultV1 =
  | Readonly<{ status: 'renamed'; dogId: string; name: string; revision: number }>
  | Readonly<{
      status: 'rejected';
      reason: 'forbidden' | 'not-found' | 'invalid-name' | 'invalid-revision' | 'offline';
    }>
  | Readonly<{ status: 'conflict'; reason: 'name-taken' | 'stale-revision' | 'identity-exists' }>
  | Readonly<{ status: 'unavailable' | 'outcome-unknown' }>;
export interface DogProfileCommandsV1 {
  renameDog(command: RenameDogCommandV1): Promise<RenameDogResultV1>;
}

/** Comando ligado a la petición: el host resuelve el principal, no el formulario. */
export interface DogNameCommandsV1 {
  renameDog(request: RenameDogRequestV1): Promise<RenameDogResultV1>;
}

/** Datos del alta básica al finalizar el formulario (RN-DP-60). */
export interface RegisterDogCommandV1 {
  readonly operationRef: string;
  readonly name: string;
  readonly breed: DogBreedSelectionV1;
  readonly sex: 'male' | 'female' | 'unknown';
  readonly birthDate?: string | null;
}

export type RegisterDogResultV1 =
  | Readonly<{ status: 'registered'; dogId: string }>
  | Readonly<{
      status: 'rejected';
      reason:
        | 'offline'
        | 'forbidden'
        | 'invalid-operation'
        | 'invalid-name'
        | 'invalid-breed'
        | 'invalid-sex'
        | 'invalid-birth-date';
    }>
  | Readonly<{
      status: 'conflict';
      reason: 'name-taken' | 'stale-revision' | 'identity-exists' | 'operation-key-reused';
    }>
  | Readonly<{ status: 'unavailable' | 'outcome-unknown' }>;

export interface DogRegistrationCommandsV1 {
  registerDog(command: RegisterDogCommandV1): Promise<RegisterDogResultV1>;
}
