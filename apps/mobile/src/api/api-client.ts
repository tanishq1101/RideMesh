import type { RefreshSessionResponse } from '@ridemitra/contracts';

import { sessionStore } from './session-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/v1';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  authenticated?: boolean;
  retryAfterRefresh?: boolean;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const authenticated = options.authenticated ?? true;
  const session = authenticated ? await sessionStore.get() : null;
  const headers: Record<string, string> = {
    accept: 'application/json',
    ...options.headers,
  };
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (session !== null) {
    headers.authorization = `Bearer ${session.tokens.accessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError('Network unavailable', 0, 'OFFLINE');
  }

  if (
    response.status === 401 &&
    authenticated &&
    session !== null &&
    (options.retryAfterRefresh ?? true)
  ) {
    const refreshed = await refreshSession(session.tokens.refreshToken);
    if (refreshed) {
      return apiRequest<T>(path, {
        ...options,
        retryAfterRefresh: false,
      });
    }
  }

  if (!response.ok) {
    const payload = await readPayload(response);
    throw new ApiError(
      typeof payload.message === 'string'
        ? payload.message
        : `Request failed with ${response.status}`,
      response.status,
      typeof payload.code === 'string' ? payload.code : undefined,
    );
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function refreshSession(refreshToken: string): Promise<boolean> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    return false;
  }
  if (!response.ok) {
    if (response.status === 401) await sessionStore.clear();
    return false;
  }
  await sessionStore.updateAfterRefresh(
    (await response.json()) as RefreshSessionResponse,
  );
  return true;
}

async function readPayload(
  response: Response,
): Promise<Record<string, unknown>> {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}
