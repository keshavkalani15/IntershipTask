import type { ApiErrorPayload, SessionInfo } from "../../shared/types";

export class HttpApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "HttpApiError";
    this.status = status;
    this.code = code;
  }
}

export class NetworkFailureError extends Error {
  constructor(message = "Unable to reach the server.") {
    super(message);
    this.name = "NetworkFailureError";
  }
}

export const SESSION_EXPIRED_EVENT = 'road-monitor:session-expired';

export async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, {
      credentials: "include",
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new NetworkFailureError("Unable to reach the service. Please try again.");
  }

  if (!response.ok) {
    let code = "REQUEST_FAILED";
    let message = "Request failed.";
    try {
      const payload = (await response.json()) as Partial<ApiErrorPayload>;
      if (payload?.error?.code) code = payload.error.code;
      if (payload?.error?.message) message = payload.error.message;
    } catch {
      // Ignore JSON parsing failure on non-JSON error responses.
    }
    if (response.status === 401) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    throw new HttpApiError(response.status, code, message);
  }

  return (await response.json()) as T;
}

export async function fetchCurrentSession(): Promise<SessionInfo | null> {
  try {
    return await requestJson<SessionInfo>("/api/me");
  } catch (error) {
    if (error instanceof HttpApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}
