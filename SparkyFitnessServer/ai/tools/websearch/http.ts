export const REQUEST_TIMEOUT_MS = 10000;

export interface FetchJsonInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export async function fetchJson<T>(
  url: string,
  backend: string,
  init: FetchJsonInit = {}
): Promise<T> {
  const response = await fetch(url, {
    method: init.method ?? 'GET',
    headers: { Accept: 'application/json', ...init.headers },
    body: init.body,
    signal: init.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`${backend} answered ${response.status}`);
  }

  return (await response.json()) as T;
}
