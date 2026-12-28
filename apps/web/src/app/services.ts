import { HttpClient } from '../shared/api/http-client.js';
import { createAuthApi } from '../features/auth/api/auth-api.js';
import { SessionStore } from './session/session-store.js';
import { createOwnerApi } from '../features/account/api/owner-api.js';
import { createDogsApi } from '../features/dogs/api/dogs-api.js';

export function createWebServices() {
  const http = new HttpClient();
  const auth = createAuthApi(http);
  return {
    auth,
    session: new SessionStore(auth),
    owners: createOwnerApi(http),
    dogs: createDogsApi(http),
  };
}
export type WebServices = ReturnType<typeof createWebServices>;
