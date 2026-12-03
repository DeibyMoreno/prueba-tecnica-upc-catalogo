import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const path = request.path ?? request.url.split('?')[0];

    const isHttpException = exception instanceof HttpException;
    const statusCode = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse = isHttpException
      ? exception.getResponse()
      : undefined;

    const message = this.resolveMessage(exception, exceptionResponse);
    const error = this.resolveError(statusCode, exceptionResponse);
    const details = this.resolveDetails(exception, exceptionResponse);

    if (!isHttpException) {
      this.logger.error(
        `${request.method} ${path} -> ${statusCode}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(statusCode).json({
      statusCode,
      error,
      message,
      timestamp: new Date().toISOString(),
      path,
      method: request.method,
      details,
    });
  }

  private resolveMessage(
    exception: unknown,
    exceptionResponse: string | object | undefined,
  ): string {
    if (typeof exceptionResponse === 'string') {
      return exceptionResponse;
    }

    if (exceptionResponse && typeof exceptionResponse === 'object') {
      const responseMessage = (exceptionResponse as { message?: unknown })
        .message;

      if (Array.isArray(responseMessage)) {
        return responseMessage.join(', ');
      }

      if (typeof responseMessage === 'string') {
        return responseMessage;
      }
    }

    if (exception instanceof Error) {
      return exception.message;
    }

    return String(exception);
  }

  private resolveError(
    statusCode: number,
    exceptionResponse: string | object | undefined,
  ): string {
    if (exceptionResponse && typeof exceptionResponse === 'object') {
      const responseError = (exceptionResponse as { error?: unknown }).error;

      if (typeof responseError === 'string') {
        return responseError;
      }
    }

    return STATUS_CODES[statusCode] ?? 'Error';
  }

  private resolveDetails(
    exception: unknown,
    exceptionResponse: string | object | undefined,
  ): Record<string, unknown> {
    if (exceptionResponse && typeof exceptionResponse === 'object') {
      return { ...(exceptionResponse as Record<string, unknown>) };
    }

    if (exceptionResponse !== undefined) {
      return { message: exceptionResponse };
    }

    if (exception instanceof Error) {
      return {
        name: exception.name,
        message: exception.message,
        stack: exception.stack,
      };
    }

    return { name: 'Error', message: String(exception) };
  }
}
