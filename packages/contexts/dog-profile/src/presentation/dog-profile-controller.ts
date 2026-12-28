import type { DogProfileCommandsV1, RenameDogCommandV1 } from '../contracts/index.js';

export type RenameDogViewState =
  | Readonly<{ status: 'saved'; dogId: string; name: string }>
  | Readonly<{ status: 'error'; message: string }>;

/** Presentación independiente de React: compartible entre web y móvil. */
export class DogProfileController {
  constructor(private readonly commands: DogProfileCommandsV1) {}

  async renameDog(command: RenameDogCommandV1): Promise<RenameDogViewState> {
    try {
      const result = await this.commands.renameDog(command);
      switch (result.status) {
        case 'renamed':
          return { status: 'saved', dogId: result.dogId, name: result.name };
        case 'unavailable':
          return { status: 'error', message: 'No podemos guardar los cambios todavía.' };
        case 'outcome-unknown':
          return {
            status: 'error',
            message: 'No pudimos confirmar el cambio. Consulta el perfil antes de reintentar.',
          };
        case 'conflict':
          return {
            status: 'error',
            message:
              result.reason === 'name-taken'
                ? 'Ya tienes un perro con ese nombre exacto.'
                : 'El perfil cambió. Actualízalo antes de guardar.',
          };
        case 'rejected':
          switch (result.reason) {
            case 'invalid-name':
              return { status: 'error', message: 'Escribe el nombre del perro.' };
            case 'invalid-revision':
              return { status: 'error', message: 'Actualiza el perfil antes de guardar.' };
            case 'offline':
              return { status: 'error', message: 'Necesitas conexión para guardar.' };
            case 'forbidden':
              return { status: 'error', message: 'No puedes modificar este perfil.' };
            case 'not-found':
              return { status: 'error', message: 'No encontramos este perfil.' };
          }
      }
    } catch {
      return { status: 'error', message: 'No pudimos guardar. Inténtalo de nuevo.' };
    }
  }
}
