import {
  Body,
  Controller,
  Get,
  Header,
  HttpException,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import type {
  ListMyDogsResultV1,
  RegisterDogResultV1,
  RenameDogResultV1,
} from '@drako/dog-profile/contracts';
import { API_BACKEND } from '../composition/api-backend.js';
import type { ApiBackend } from '../composition/api-backend.js';
import { readRegistrationInput } from './registration-input.js';

@Controller('api/v1/dogs')
export class DogsController {
  constructor(@Inject(API_BACKEND) private readonly backend: ApiBackend) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Req() request: IncomingMessage): Promise<ListMyDogsResultV1> {
    const dogs = await this.resolveDogs(request);
    const result = await dogs.listMyDogs();
    if (result.status === 'denied') throw new HttpException(result, HttpStatus.FORBIDDEN);
    if (result.status === 'unavailable') {
      throw new HttpException(result, HttpStatus.SERVICE_UNAVAILABLE);
    }
    return result;
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async register(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<RegisterDogResultV1> {
    const dogs = await this.resolveDogs(request);
    const command = readRegistrationInput(body);
    if (command === null) {
      throw new HttpException({ status: 'invalid-input' }, HttpStatus.BAD_REQUEST);
    }

    const result = await dogs
      .registerDog(command)
      .catch(() => ({ status: 'unavailable' as const }));
    if (result.status === 'registered') return result;
    if (result.status === 'conflict') throw new HttpException(result, HttpStatus.CONFLICT);
    if (result.status === 'rejected') {
      const status =
        result.reason === 'forbidden'
          ? HttpStatus.FORBIDDEN
          : result.reason === 'offline'
            ? HttpStatus.SERVICE_UNAVAILABLE
            : HttpStatus.UNPROCESSABLE_ENTITY;
      throw new HttpException(result, status);
    }
    throw new HttpException(result, HttpStatus.SERVICE_UNAVAILABLE);
  }

  private async resolveDogs(request: IncomingMessage) {
    const access = await this.backend.resolveDogs(request);
    switch (access.status) {
      case 'allowed':
        return access.dogs;
      case 'anonymous':
        throw new HttpException(access, HttpStatus.UNAUTHORIZED);
      case 'profile-missing':
        throw new HttpException(access, HttpStatus.FORBIDDEN);
      case 'association-conflict':
        throw new HttpException(access, HttpStatus.CONFLICT);
      case 'unavailable':
        throw new HttpException(access, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  @Patch(':dogId/name')
  @Header('Cache-Control', 'no-store')
  async rename(
    @Req() request: IncomingMessage,
    @Param('dogId') dogId: string,
    @Body() body: unknown,
  ): Promise<RenameDogResultV1> {
    const dogs = await this.resolveDogs(request);
    if (
      body === null ||
      typeof body !== 'object' ||
      !('name' in body) ||
      typeof body.name !== 'string' ||
      !('expectedRevision' in body) ||
      typeof body.expectedRevision !== 'number' ||
      !Number.isSafeInteger(body.expectedRevision) ||
      body.expectedRevision < 1
    ) {
      throw new HttpException({ status: 'invalid-input' }, HttpStatus.BAD_REQUEST);
    }
    const result = await dogs
      .renameDog({ dogId, name: body.name, expectedRevision: body.expectedRevision })
      .catch(() => ({ status: 'unavailable' as const }));
    if (result.status === 'renamed') return result;
    if (result.status === 'conflict') throw new HttpException(result, HttpStatus.CONFLICT);
    if (result.status === 'rejected') {
      const status =
        result.reason === 'forbidden'
          ? HttpStatus.FORBIDDEN
          : result.reason === 'not-found'
            ? HttpStatus.NOT_FOUND
            : result.reason === 'offline'
              ? HttpStatus.SERVICE_UNAVAILABLE
              : HttpStatus.UNPROCESSABLE_ENTITY;
      throw new HttpException(result, status);
    }
    throw new HttpException(result, HttpStatus.SERVICE_UNAVAILABLE);
  }
}
