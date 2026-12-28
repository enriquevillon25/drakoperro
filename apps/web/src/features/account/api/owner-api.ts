import { z } from 'zod';
import type { MyOwnerProfileResultV1 } from '@drako/owner-profile/contracts';
import type { HttpClient } from '../../../shared/api/http-client.js';

const result = z.union([
  z.object({
    status: z.literal('found'),
    profile: z.object({
      ownerId: z.string().min(1),
      firstName: z.string(),
      lastName: z.string(),
      country: z.object({ countryRef: z.string() }).nullable(),
      revision: z.string().min(1),
    }),
  }),
  z.object({
    status: z.enum(['anonymous', 'profile-missing', 'association-conflict', 'unavailable']),
  }),
]);
export function createOwnerApi(http: HttpClient) {
  return {
    get: (signal: AbortSignal): Promise<MyOwnerProfileResultV1> =>
      http.request('/api/v1/owner-profile', (input) => result.parse(input), { signal }),
  };
}
