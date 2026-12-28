import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';
import type {
  ConfirmEmailVerificationCodeResultV1,
  RequestEmailVerificationCodeResultV1,
} from '@drako/identity-access/contracts';
import { API_BACKEND } from '../composition/api-backend.js';
import type { ApiBackend } from '../composition/api-backend.js';

const errorStatus = {
  cooldown: HttpStatus.TOO_MANY_REQUESTS,
  incorrect: HttpStatus.UNPROCESSABLE_ENTITY,
  'attempts-exhausted': HttpStatus.TOO_MANY_REQUESTS,
  expired: HttpStatus.GONE,
  'invalid-input': HttpStatus.BAD_REQUEST,
  rejected: HttpStatus.FORBIDDEN,
  unavailable: HttpStatus.SERVICE_UNAVAILABLE,
};

@Controller('api/v1/auth/email-verification')
export class EmailVerificationController {
  constructor(@Inject(API_BACKEND) private readonly backend: ApiBackend) {}

  @Post('code')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async requestCode(@Body() body: unknown): Promise<RequestEmailVerificationCodeResultV1> {
    const value = readBody(body);
    if (typeof value.continuationRef !== 'string') throw invalidInput();
    const result = await this.commands().requestCode({ continuationRef: value.continuationRef });
    if (result.status === 'requested') return result;
    throw new HttpException(result, errorStatus[result.status]);
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async confirmCode(@Body() body: unknown): Promise<ConfirmEmailVerificationCodeResultV1> {
    const { continuationRef, challengeRef, code } = readBody(body);
    if (
      typeof continuationRef !== 'string' ||
      typeof challengeRef !== 'string' ||
      typeof code !== 'string'
    ) {
      throw invalidInput();
    }
    const result = await this.commands().confirmCode({ continuationRef, challengeRef, code });
    if (result.status === 'verified') return result;
    throw new HttpException(result, errorStatus[result.status]);
  }

  private commands() {
    const commands = this.backend.verificationCommands();
    if (!commands)
      throw new HttpException({ status: 'unavailable' }, HttpStatus.SERVICE_UNAVAILABLE);
    return commands;
  }
}

function readBody(body: unknown): Record<string, unknown> {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw invalidInput();
  return body as Record<string, unknown>;
}

function invalidInput(): HttpException {
  return new HttpException({ status: 'invalid-input' }, HttpStatus.BAD_REQUEST);
}
