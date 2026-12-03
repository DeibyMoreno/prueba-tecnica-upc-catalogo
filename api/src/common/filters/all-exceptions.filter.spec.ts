import {
  ArgumentsHost,
  BadRequestException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { vi, type MockInstance } from 'vitest';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

function createHost(
  request: { url: string; path?: string; method: string } = {
    url: '/products',
    method: 'POST',
  },
) {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, json, status };
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  let errorSpy: MockInstance<typeof Logger.prototype.error>;

  beforeEach(() => {
    errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  it('returns the technical details for unknown errors', () => {
    const { host, json, status } = createHost();

    filter.catch(new Error('boom'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: 'boom',
        path: '/products',
        method: 'POST',
        timestamp: expect.any(String),
        details: expect.objectContaining({
          name: 'Error',
          message: 'boom',
          stack: expect.any(String),
        }),
      }),
    );
  });

  it('redacts the query string from the path and the error log', () => {
    const { host, json, status } = createHost({
      url: '/auth/login?username=admin%40prueba.local&password=Admin123%21',
      method: 'GET',
    });
    errorSpy.mockClear();

    filter.catch(new Error('boom'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/auth/login',
      }),
    );
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('GET /auth/login -> 500'),
      expect.anything(),
    );
    const [logMessage] = errorSpy.mock.calls[0];
    expect(String(logMessage)).not.toContain('password');
  });

  it('preserves the original HttpException response', () => {
    const { host, json, status } = createHost();
    const exception = new BadRequestException({
      message: 'invalid payload',
      error: 'Bad Request',
      details: { field: 'name' },
    });

    filter.catch(exception, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'Bad Request',
        message: 'invalid payload',
        details: {
          message: 'invalid payload',
          error: 'Bad Request',
          details: { field: 'name' },
        },
      }),
    );
  });

  it('joins validation message arrays', () => {
    const { host, json } = createHost();
    const exception = new BadRequestException({
      message: ['name should not be empty', 'price must be positive'],
      error: 'Bad Request',
    });

    filter.catch(exception, host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'name should not be empty, price must be positive',
      }),
    );
  });
});
