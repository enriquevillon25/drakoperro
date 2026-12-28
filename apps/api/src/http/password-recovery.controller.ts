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
  ConfirmPasswordRecoveryResultV1,
  RequestPasswordRecoveryResultV1,
  ResetPasswordResultV1,
} from '@drako/identity-access/contracts';
import { API_BACKEND } from '../composition/api-backend.js';
import type { ApiBackend } from '../composition/api-backend.js';

@Controller('api/v1/auth/password-recovery')
export class PasswordRecoveryController {
  constructor(@Inject(API_BACKEND) private readonly backend: ApiBackend) {}

  @Post('code')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  async requestCode(@Body() body: unknown): Promise<RequestPasswordRecoveryResultV1> {
    const { email } = readBody(body);
    if (typeof email !== 'string') throw invalid();
    const result = await this.commands().requestCode({ email });
    if (result.status === 'accepted') return result;
    throw new HttpException(
      result,
      result.status === 'invalid-input' ? HttpStatus.BAD_REQUEST : HttpStatus.SERVICE_UNAVAILABLE,
    );
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async confirm(@Body() body: unknown): Promise<ConfirmPasswordRecoveryResultV1> {
    const { recoveryRef, code } = readBody(body);
    if (typeof recoveryRef !== 'string' || typeof code !== 'string') throw invalid();
    const result = await this.commands().confirmCode({ recoveryRef, code });
    if (result.status === 'reset-authorized') return result;
    const status =
      result.status === 'invalid-input'
        ? HttpStatus.BAD_REQUEST
        : result.status === 'incorrect'
          ? HttpStatus.UNPROCESSABLE_ENTITY
          : result.status === 'expired'
            ? HttpStatus.GONE
            : result.status === 'attempts-exhausted'
              ? HttpStatus.TOO_MANY_REQUESTS
              : result.status === 'rejected'
                ? HttpStatus.FORBIDDEN
                : HttpStatus.SERVICE_UNAVAILABLE;
    throw new HttpException(result, status);
  }

  @Post('reset')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async reset(@Body() body: unknown): Promise<ResetPasswordResultV1> {
    const { resetRef, newPassword } = readBody(body);
    if (typeof resetRef !== 'string' || typeof newPassword !== 'string') throw invalid();
    const result = await this.commands().resetPassword({ resetRef, newPassword });
    if (result.status === 'password-reset') return result;
    const status =
      result.status === 'invalid-input'
        ? HttpStatus.BAD_REQUEST
        : result.status === 'invalid-password'
          ? HttpStatus.UNPROCESSABLE_ENTITY
          : result.status === 'expired'
            ? HttpStatus.GONE
            : result.status === 'rejected'
              ? HttpStatus.FORBIDDEN
              : HttpStatus.SERVICE_UNAVAILABLE;
    throw new HttpException(result, status);
  }

  private commands() {
    const commands = this.backend.passwordRecoveryCommands();
    if (!commands)
      throw new HttpException({ status: 'unavailable' }, HttpStatus.SERVICE_UNAVAILABLE);
    return commands;
  }
}

function invalid(): HttpException {
  return new HttpException({ status: 'invalid-input' }, HttpStatus.BAD_REQUEST);
}
function readBody(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid();
  return body as Record<string, unknown>;
}
