import type { DogBreedSelectionV1 } from './profile.js';

export interface DogListItemV1 {
  readonly dogId: string;
  /** Revisión del perfil para escrituras optimistas; no es la revisión de la colección. */
  readonly revision: number;
  readonly name: string;
  readonly breed: DogBreedSelectionV1;
  readonly birthDate: string | null;
  readonly deathDate: string | null;
  /** Identidad para resolver la foto mediante acceso autorizado. */
  readonly profilePhotoId: string | null;
}

export type ListMyDogsResultV1 =
  | Readonly<{
      status: 'found';
      active: readonly DogListItemV1[];
      remembered: readonly DogListItemV1[];
    }>
  | Readonly<{ status: 'denied' | 'unavailable' }>;

export interface DogProfileQueriesV1 {
  /** CU-DP-02. La consulta ya está vinculada a la identidad de la solicitud. */
  listMyDogs(): Promise<ListMyDogsResultV1>;
}
