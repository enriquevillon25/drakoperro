import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { API_BACKEND } from '../composition/api-backend.js';
import type { ApiBackend } from '../composition/api-backend.js';

@Injectable()
export class WebOriginGuard implements CanActivate {
  constructor(@Inject(API_BACKEND) private readonly backend: ApiBackend) {}

  canActivate(context: ExecutionContext): boolean {
    return this.backend.permitsWebRequest(context.switchToHttp().getRequest<IncomingMessage>());
  }
}
