import { fetchJson } from '../http.js';
import type { WebSearchBackend, WebSearchResult } from '../index.js';

interface SearxngResponse {
  results?: Array<{
    title?: string;
    url?: string;
    content?: string;
    publishedDate?: string | null;
  }>;
}

export function searxngBackend(baseUrl: string): WebSearchBackend {
  const base = baseUrl.replace(/\/+$/, '');

  return {
    name: 'searxng',
    async search(query, { count, signal }) {
      const url = `${base}/search?format=json&safesearch=1&q=${encodeURIComponent(query)}`;

      const payload = await fetchJson<SearxngResponse>(url, 'searxng', {
        headers: { 'User-Agent': 'SparkyFitness/1.0' },
        signal,
      });

      return (payload.results ?? [])
        .slice(0, count)
        .flatMap((result): WebSearchResult[] =>
          result.url
            ? [
                {
                  title: result.title ?? '',
                  url: result.url,
                  content: result.content,
                  publishedDate: result.publishedDate ?? null,
                },
              ]
            : []
        );
    },
  };
}
