import type { AuthUser, Role } from "@/lib/auth/jwt";

export type { AuthUser, Role };

export interface LoginParams {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH";

export type TokenPlacement = "auto" | "header" | "body";

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  token?: string | null;
  tokenPlacement?: TokenPlacement;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export type ApiErrorKind = "http" | "network" | "config" | "storage";

export interface ApiErrorOptions {
  kind: ApiErrorKind;
  status?: number | null;
  code: string;
  details?: unknown;
  body?: unknown;
  field?: string;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly code: string;
  readonly details?: unknown;
  readonly body?: unknown;
  readonly field?: string;

  constructor(message: string, options: ApiErrorOptions) {
    super(message);
    this.name = "ApiError";
    this.kind = options.kind;
    this.status = options.status ?? null;
    this.code = options.code;
    this.details = options.details;
    this.body = options.body;
    this.field = options.field;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export interface ApiClientOptions {
  baseUrl?: string;
  getToken?: () => string | null;
  onUnauthorized?: () => void;
}

export interface ApiClient {
  login(params: LoginParams): Promise<LoginResponse>;
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface Product {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string | null;
  updatedDate: string | null;
  addedBy: string | null;
  modifiedBy: string | null;
  sourceId: number | null;
}

export interface DeleteProductResponse {
  message: string;
  deletedId: number;
}

export interface Category {
  code: string;
  name: string;
}

export type Subcategory = Category;
