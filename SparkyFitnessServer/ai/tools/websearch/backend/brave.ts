import { fetchJson } from '../http.js';
import type { WebSearchBackend, WebSearchResult } from '../index.js';

interface BraveResponse {
  web?: {
    results?: Array<{
      title?: string;
      url?: string;
      description?: string;
      age?: string;
    }>;
  };
}

export function braveBackend(apiKey: string): WebSearchBackend {
  return {
    name: 'brave',
    async search(query, { count, signal }) {
      const url =
        `https://api.search.brave.com/res/v1/web/search?count=${count}` +
        `&q=${encodeURIComponent(query)}`;

      const payload = await fetchJson<BraveResponse>(url, 'brave', {
        headers: { 'X-Subscription-Token': apiKey },
        signal,
      });

      return (payload.web?.results ?? [])
        .slice(0, count)
        .flatMap((result): WebSearchResult[] =>
          result.url
            ? [
                {
                  title: result.title ?? '',
                  url: result.url,
                  content: result.description,
                  publishedDate: result.age ?? null,
                },
              ]
            : []
        );
    },
  };
}
