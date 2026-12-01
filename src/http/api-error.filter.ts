import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ApiProperty } from '@nestjs/swagger';
import { QueryFailedError } from 'typeorm';

export class ApiError {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['page must not be less than 1'],
  })
  message: string | string[];

  @ApiProperty({ example: '/events' })
  path: string;
}

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiErrorFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const { httpAdapter } = this.adapterHost;
    const context = host.switchToHttp();
    const response = context.getResponse();
    if (httpAdapter.isHeadersSent(response)) {
      httpAdapter.end(response);
      return;
    }

    const path = httpAdapter.getRequestUrl(context.getRequest()).split('?')[0];
    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Error interno del servidor';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      const detail =
        typeof body === 'string'
          ? body
          : (body as { message?: unknown }).message;
      if (
        statusCode < 500 &&
        (typeof detail === 'string' || Array.isArray(detail))
      ) {
        message = detail;
      }
    } else if (exception instanceof QueryFailedError) {
      const { code } = exception.driverError as { code?: string };
      if (code === '23505' || code === '23503') {
        statusCode = HttpStatus.CONFLICT;
        message =
          code === '23505' ? 'El recurso ya existe' : 'Referencia incompatible';
      }
    }
    if (statusCode >= 500) {
      this.logger.error(
        `HTTP ${statusCode} ${path}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const error: ApiError = { statusCode, message, path };
    httpAdapter.reply(response, error, statusCode);
  }
}
