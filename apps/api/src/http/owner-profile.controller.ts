import {
  Body,
  Controller,
  Get,
  Header,
  HttpException,
  HttpStatus,
  Inject,
  Patch,
  Req,
} from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import type {
  MyOwnerProfileResultV1,
  OwnerProfileChangeResultV1,
} from '@drako/owner-profile/contracts';
import { API_BACKEND } from '../composition/api-backend.js';
import type { ApiBackend } from '../composition/api-backend.js';

const errorStatus = {
  anonymous: HttpStatus.UNAUTHORIZED,
  'profile-missing': HttpStatus.NOT_FOUND,
  'association-conflict': HttpStatus.CONFLICT,
  unavailable: HttpStatus.SERVICE_UNAVAILABLE,
  conflict: HttpStatus.CONFLICT,
  'invalid-input': HttpStatus.UNPROCESSABLE_ENTITY,
};

@Controller('api/v1/owner-profile')
export class OwnerProfileController {
  constructor(@Inject(API_BACKEND) private readonly backend: ApiBackend) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async get(@Req() request: IncomingMessage): Promise<MyOwnerProfileResultV1> {
    const result = await this.requireProfile(request).getMyProfile();
    if (result.status === 'found') return result;
    throw new HttpException(result, errorStatus[result.status]);
  }

  @Patch('name')
  @Header('Cache-Control', 'no-store')
  async changeName(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<OwnerProfileChangeResultV1> {
    const profile = this.requireProfile(request);
    if (
      body === null ||
      typeof body !== 'object' ||
      !('firstName' in body) ||
      typeof body.firstName !== 'string' ||
      !('lastName' in body) ||
      typeof body.lastName !== 'string' ||
      !('expectedRevision' in body) ||
      typeof body.expectedRevision !== 'string'
    ) {
      throw new HttpException({ status: 'invalid-input' }, HttpStatus.BAD_REQUEST);
    }
    const result = await profile.updateMyName({
      firstName: body.firstName,
      lastName: body.lastName,
      expectedRevision: body.expectedRevision,
    });
    if (result.status === 'updated') return result;
    throw new HttpException(result, errorStatus[result.status]);
  }

  private requireProfile(request: IncomingMessage) {
    const profile = this.backend.ownerProfileForRequest(request);
    if (!profile)
      throw new HttpException({ status: 'unavailable' }, HttpStatus.SERVICE_UNAVAILABLE);
    return profile;
  }
}
