import { Catch, HttpException, HttpStatus } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { IncomingMessage, ServerResponse } from 'node:http';

const badRequestStatus: number = HttpStatus.BAD_REQUEST;

/** También cubre JSON mal formado que Nest rechaza antes de entrar al controlador. */
@Catch(HttpException)
export class CredentialInputFilter extends BaseExceptionFilter<HttpException> {
  override catch(exception: HttpException, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<IncomingMessage>();
    if (
      exception.getStatus() === badRequestStatus &&
      /^\/api\/v1\/auth\//i.test(request.url ?? '')
    ) {
      http.getResponse<ServerResponse>().setHeader('Cache-Control', 'no-store');
      super.catch(new HttpException({ status: 'invalid-input' }, HttpStatus.BAD_REQUEST), host);
      return;
    }
    super.catch(exception, host);
  }
}
