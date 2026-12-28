import { z } from 'zod';
import type {
  ListMyDogsResultV1,
  RegisterDogCommandV1,
  RegisterDogResultV1,
} from '@drako/dog-profile/contracts';
import type { HttpClient } from '../../../shared/api/http-client.js';

const breed = z.union([
  z.object({ kind: z.enum(['mixed', 'unknown']) }),
  z.object({ kind: z.literal('identified'), breedId: z.string().min(1) }),
]);
const dog = z.object({
  dogId: z.string().min(1),
  revision: z.number().int().positive(),
  name: z.string(),
  breed,
  birthDate: z.string().nullable(),
  deathDate: z.string().nullable(),
  profilePhotoId: z.string().nullable(),
});
const list = z.union([
  z.object({ status: z.literal('found'), active: z.array(dog), remembered: z.array(dog) }),
  z.object({ status: z.enum(['denied', 'unavailable']) }),
]);
const registration = z.union([
  z.object({ status: z.literal('registered'), dogId: z.string().min(1) }),
  z.object({
    status: z.literal('rejected'),
    reason: z.enum([
      'offline',
      'forbidden',
      'invalid-operation',
      'invalid-name',
      'invalid-breed',
      'invalid-sex',
      'invalid-birth-date',
    ]),
  }),
  z.object({
    status: z.literal('conflict'),
    reason: z.enum(['name-taken', 'stale-revision', 'identity-exists', 'operation-key-reused']),
  }),
  z.object({ status: z.enum(['unavailable', 'outcome-unknown']) }),
]);
export function createDogsApi(http: HttpClient) {
  return {
    list: (signal: AbortSignal): Promise<ListMyDogsResultV1> =>
      http.request('/api/v1/dogs', (input) => list.parse(input), { signal }),
    register: (body: RegisterDogCommandV1): Promise<RegisterDogResultV1> =>
      http.request('/api/v1/dogs', (input) => registration.parse(input), {
        method: 'POST',
        body,
        acceptErrorResponse: true,
      }),
  };
}
