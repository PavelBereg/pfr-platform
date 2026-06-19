"use client";

import { useAuthStore } from "@/store/auth-store";
import type { User } from "@/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";
const ASSET_BASE_URL = API_URL.replace(/\/api$/, "");
const WS_URL = process.env.NEXT_PUBLIC_WS_URL;

type RequestOptions = RequestInit & {
  authenticated?: boolean;
};

async function handleResponse<T>(response: Response) {
  if (response.status === 204) {
    return null as T;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message ?? "Ошибка запроса");
  }

  return data as T;
}

async function refreshSession() {
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include"
  });

  if (!response.ok) {
    useAuthStore.getState().clearSession();
    return null;
  }

  const data = (await response.json()) as { accessToken: string; user: User };
  useAuthStore.getState().setSession(data);
  return data.accessToken;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { authenticated = true, headers, body, ...rest } = options;
  const token = useAuthStore.getState().accessToken;
  const requestHeaders = new Headers(headers);
  const isFormData = body instanceof FormData;

  if (!isFormData && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  const doRequest = (authToken?: string | null) => {
    const nextHeaders = new Headers(requestHeaders);

    if (authToken && authenticated) {
      nextHeaders.set("Authorization", `Bearer ${authToken}`);
    } else {
      nextHeaders.delete("Authorization");
    }

    return fetch(`${API_URL}${path}`, {
      ...rest,
      body,
      headers: nextHeaders,
      credentials: "include",
      cache: "no-store"
    });
  };

  let response = await doRequest(token);

  if (response.status === 401 && authenticated && !path.startsWith("/auth/")) {
    const nextToken = await refreshSession();
    if (nextToken) {
      response = await doRequest(nextToken);
    }
  }

  return handleResponse<T>(response);
}

export const api = {
  get: <T>(path: string, authenticated = true) =>
    apiFetch<T>(path, { method: "GET", authenticated }),
  post: <T>(path: string, body?: BodyInit | object, authenticated = true) =>
    apiFetch<T>(path, {
      method: "POST",
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
      authenticated
    }),
  patch: <T>(path: string, body?: BodyInit | object, authenticated = true) =>
    apiFetch<T>(path, {
      method: "PATCH",
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
      authenticated
    }),
  delete: <T>(path: string, authenticated = true) =>
    apiFetch<T>(path, { method: "DELETE", authenticated })
};

export async function logoutAction() {
  await api.post("/auth/logout", undefined, true);
  useAuthStore.getState().clearSession();
}

export function getAssetUrl(path: string) {
  if (path.startsWith("http")) {
    return path;
  }

  return `${ASSET_BASE_URL}${path}`;
}

export function getRealtimeUrl(accessToken: string) {
  if (WS_URL) {
    const wsUrl = new URL(WS_URL);
    wsUrl.searchParams.set("token", accessToken);
    return wsUrl.toString();
  }

  const apiUrl = new URL(ASSET_BASE_URL);
  apiUrl.protocol = apiUrl.protocol === "https:" ? "wss:" : "ws:";
  apiUrl.pathname = "/ws";
  apiUrl.searchParams.set("token", accessToken);
  return apiUrl.toString();
}
