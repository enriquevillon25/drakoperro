import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  CurrentSessionResultV1,
  SignInResultV1,
  SignOutResultV1,
} from '@drako/identity-access/contracts';
import { API_BACKEND } from '../composition/api-backend.js';
import type { ApiBackend } from '../composition/api-backend.js';

@Controller('api/v1/auth')
export class SessionController {
  constructor(@Inject(API_BACKEND) private readonly backend: ApiBackend) {}

  @Get('session')
  @Header('Cache-Control', 'no-store')
  async restore(@Req() request: IncomingMessage): Promise<CurrentSessionResultV1> {
    const session = await this.backend.restoreSession(request);
    if (session.status === 'unavailable') {
      throw new HttpException(session, HttpStatus.SERVICE_UNAVAILABLE);
    }
    return session;
  }

  @Post('password')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async signIn(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body() body: unknown,
  ): Promise<SignInResultV1> {
    if (
      body === null ||
      typeof body !== 'object' ||
      !('email' in body) ||
      typeof body.email !== 'string' ||
      !('password' in body) ||
      typeof body.password !== 'string'
    ) {
      throw new HttpException({ status: 'invalid-input' }, HttpStatus.BAD_REQUEST);
    }
    const result = await this.backend.signInWithPassword(request, response, {
      email: body.email,
      password: body.password,
    });
    if (result.status === 'rejected') throw new HttpException(result, HttpStatus.UNAUTHORIZED);
    if (result.status === 'unavailable')
      throw new HttpException(result, HttpStatus.SERVICE_UNAVAILABLE);
    return result;
  }

  @Post('sign-out')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async signOut(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<SignOutResultV1> {
    const result = await this.backend.signOut(request, response);
    if (result.status === 'unavailable')
      throw new HttpException(result, HttpStatus.SERVICE_UNAVAILABLE);
    return result;
  }
}
