import {
  ApiError,
  type ApiClient,
  type ApiClientOptions,
  type ApiRequestOptions,
  type HttpMethod,
  type LoginParams,
  type LoginResponse,
  type TokenPlacement,
} from "./types";

export { ApiError, isApiError } from "./types";

interface ContractErrorBody {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown;
  field?: unknown;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isErrorBody(value: unknown): value is ContractErrorBody {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.statusCode === "number" &&
    typeof candidate.error === "string" &&
    typeof candidate.message === "string"
  );
}

function resolveBaseUrl(override?: string): string {
  const baseUrl = override ?? process.env.NEXT_PUBLIC_API_URL;
  if (!baseUrl) {
    throw new ApiError(
      "Falta configuración del Front: NEXT_PUBLIC_API_URL.",
      { kind: "config", code: "ConfigError" },
    );
  }
  return baseUrl.replace(/\/+$/, "");
}

function resolveSecret(): string {
  const secret = process.env.NEXT_PUBLIC_JWT_SECRET;
  if (!secret) {
    throw new ApiError(
      "Falta configuración del Front: NEXT_PUBLIC_JWT_SECRET.",
      { kind: "config", code: "ConfigError" },
    );
  }
  return secret;
}

function resolvePlacement(
  placement: TokenPlacement,
  method: HttpMethod,
): "header" | "body" {
  if (placement !== "auto") {
    return placement;
  }
  return method === "GET" ? "header" : "body";
}

function safelyCallUnauthorized(handler?: () => void): void {
  if (!handler) {
    return;
  }
  try {
    handler();
  } catch {
    return;
  }
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function perform<T>(
  path: string,
  requestOptions: ApiRequestOptions,
  clientOptions: ApiClientOptions,
  getToken: () => string | null,
): Promise<T> {
  const baseUrl = resolveBaseUrl(clientOptions.baseUrl);
  const secret = resolveSecret();
  const method = requestOptions.method ?? "GET";
  const token =
    requestOptions.token === undefined ? getToken() : requestOptions.token;
  const placement = resolvePlacement(
    requestOptions.tokenPlacement ?? "auto",
    method,
  );
  const headers = new Headers(requestOptions.headers);
  headers.set("Accept", "application/json");
  headers.set("X-Jwt-Secret", secret);

  let body: string | undefined;

  if (requestOptions.body !== undefined) {
    let payload: unknown = requestOptions.body;

    if (placement === "body") {
      if (!isPlainObject(requestOptions.body)) {
        throw new ApiError(
          "El cuerpo de una petición con token en el body debe ser un objeto.",
          { kind: "config", code: "ConfigError" },
        );
      }
      payload = token
        ? { ...requestOptions.body, token }
        : requestOptions.body;
    }

    body = JSON.stringify(payload);
    headers.set("Content-Type", "application/json");
  } else if (placement === "body" && token) {
    body = JSON.stringify({ token });
    headers.set("Content-Type", "application/json");
  }

  if (placement === "header" && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: requestOptions.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(
      "No se pudo conectar con la API. Verifica que esté en marcha.",
      { kind: "network", code: "NetworkError" },
    );
  }

  const data = await parseBody(response);

  if (!response.ok) {
    const errorBody = isErrorBody(data) ? data : null;
    throw new ApiError(errorBody?.message ?? `Error HTTP ${response.status}`, {
      kind: "http",
      status: response.status,
      code: errorBody?.error ?? `HTTP_${response.status}`,
      details: errorBody?.details,
      body: data,
      field:
        typeof errorBody?.field === "string" ? errorBody.field : undefined,
    });
  }

  return data as T;
}

export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const getToken = options.getToken ?? (() => null);

  async function request<T>(
    path: string,
    requestOptions: ApiRequestOptions = {},
  ): Promise<T> {
    try {
      return await perform<T>(path, requestOptions, options, getToken);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.kind === "http" &&
        error.status === 401
      ) {
        safelyCallUnauthorized(options.onUnauthorized);
      }
      throw error;
    }
  }

  async function login(params: LoginParams): Promise<LoginResponse> {
    const username = encodeURIComponent(params.username);
    const password = encodeURIComponent(params.password);

    return perform<LoginResponse>(
      `/auth/login?username=${username}&password=${password}`,
      { method: "GET", token: null },
      options,
      getToken,
    );
  }

  return { login, request };
}
