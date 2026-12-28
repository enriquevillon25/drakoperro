import 'reflect-metadata';
import { Module } from '@nestjs/common';
import type { DynamicModule, NestApplicationOptions } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import { CredentialInputFilter } from '../http/credential-input.filter.js';
import { DogsController } from '../http/dogs.controller.js';
import { EmailVerificationController } from '../http/email-verification.controller.js';
import { HealthController } from '../http/health.controller.js';
import { OwnerProfileController } from '../http/owner-profile.controller.js';
import { AccountRegistrationController } from '../http/account-registration.controller.js';
import { PasswordRecoveryController } from '../http/password-recovery.controller.js';
import { SessionController } from '../http/session.controller.js';
import { WebOriginGuard } from '../http/web-origin.guard.js';
import { API_BACKEND, ApiBackend } from './api-backend.js';
import type { ApiConfiguration } from './api-backend.js';

@Module({})
class ApiModule {
  static configure(configuration: ApiConfiguration): DynamicModule {
    return {
      module: ApiModule,
      controllers: [
        HealthController,
        DogsController,
        OwnerProfileController,
        SessionController,
        EmailVerificationController,
        AccountRegistrationController,
        PasswordRecoveryController,
      ],
      providers: [
        { provide: API_BACKEND, useValue: new ApiBackend(configuration) },
        { provide: APP_GUARD, useClass: WebOriginGuard },
      ],
    };
  }
}

export async function createApi(
  configuration: ApiConfiguration = {},
  options: NestApplicationOptions = {},
  web?: Readonly<{ directory: string }>,
): Promise<NestExpressApplication> {
  const api = await NestFactory.create<NestExpressApplication>(
    ApiModule.configure(configuration),
    options,
  );
  api.useGlobalFilters(new CredentialInputFilter(api.getHttpAdapter()));
  if (web) {
    const index = await readFile(join(web.directory, 'index.html'));
    api.useStaticAssets(web.directory, { index: false, redirect: false, dotfiles: 'deny' });
    api.use((request: IncomingMessage, response: ServerResponse, next: () => void) => {
      const path = (request.url ?? '/').split('?')[0] ?? '/';
      if (
        (request.method !== 'GET' && request.method !== 'HEAD') ||
        path === '/api' ||
        path.startsWith('/api/') ||
        !request.headers.accept?.includes('text/html') ||
        path.split('/').some((part) => part.startsWith('.'))
      ) {
        next();
        return;
      }
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.setHeader('Cache-Control', 'no-cache');
      response.end(request.method === 'HEAD' ? undefined : index);
    });
  }
  return api;
}
