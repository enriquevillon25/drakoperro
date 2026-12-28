import {
  Body,
  Controller,
  Get,
  Header,
  HttpException,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';
import type {
  RegisterPasswordAccountResultV1,
  RegistrationPolicyV1,
} from '@drako/identity-access/contracts';
import { API_BACKEND } from '../composition/api-backend.js';
import type { ApiBackend } from '../composition/api-backend.js';
import type { AccountRegistrationRequest } from '../composition/account-registration.js';

@Controller('api/v1/auth')
export class AccountRegistrationController {
  constructor(@Inject(API_BACKEND) private readonly backend: ApiBackend) {}

  @Get('registration-policy')
  @Header('Cache-Control', 'no-store')
  policy(): RegistrationPolicyV1 {
    return this.service().policy;
  }

  @Post('register')
  @Header('Cache-Control', 'no-store')
  async register(@Body() body: unknown): Promise<RegisterPasswordAccountResultV1> {
    const service = this.service();
    const input = readRegistration(body);
    if (!input) throw new HttpException({ status: 'invalid-input' }, HttpStatus.BAD_REQUEST);
    const result = await service.register(input);
    if (result.status === 'requires-email-verification') return result;
    const status =
      result.status === 'invalid-input'
        ? HttpStatus.UNPROCESSABLE_ENTITY
        : result.status === 'email-unavailable'
          ? HttpStatus.CONFLICT
          : HttpStatus.SERVICE_UNAVAILABLE;
    throw new HttpException(result, status);
  }

  private service() {
    const service = this.backend.registrationCommands();
    if (!service)
      throw new HttpException({ status: 'unavailable' }, HttpStatus.SERVICE_UNAVAILABLE);
    return service;
  }
}

function readRegistration(body: unknown): AccountRegistrationRequest | null {
  if (
    body === null ||
    typeof body !== 'object' ||
    !('email' in body) ||
    typeof body.email !== 'string' ||
    !('password' in body) ||
    typeof body.password !== 'string' ||
    !('firstName' in body) ||
    typeof body.firstName !== 'string' ||
    !('lastName' in body) ||
    typeof body.lastName !== 'string' ||
    !('consent' in body) ||
    body.consent === null ||
    typeof body.consent !== 'object'
  )
    return null;
  const { consent } = body;
  if (
    !('termsVersion' in consent) ||
    typeof consent.termsVersion !== 'string' ||
    !('privacyVersion' in consent) ||
    typeof consent.privacyVersion !== 'string' ||
    !('termsAccepted' in consent) ||
    typeof consent.termsAccepted !== 'boolean' ||
    !('privacyAcknowledged' in consent) ||
    typeof consent.privacyAcknowledged !== 'boolean'
  )
    return null;
  return {
    email: body.email,
    password: body.password,
    firstName: body.firstName,
    lastName: body.lastName,
    consent: {
      termsVersion: consent.termsVersion,
      privacyVersion: consent.privacyVersion,
      termsAccepted: consent.termsAccepted,
      privacyAcknowledged: consent.privacyAcknowledged,
    },
  };
}
