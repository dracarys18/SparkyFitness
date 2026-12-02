import { fetchJson } from '../http.js';
import type { WebSearchBackend, WebSearchResult } from '../index.js';

interface TavilyResponse {
  results?: Array<{
    title?: string;
    url?: string;
    content?: string;
    published_date?: string | null;
  }>;
}

export function tavilyBackend(apiKey: string): WebSearchBackend {
  return {
    name: 'tavily',
    async search(query, { count, signal }) {
      const payload = await fetchJson<TavilyResponse>(
        'https://api.tavily.com/search',
        'tavily',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: apiKey,
            query,
            max_results: count,
            search_depth: 'basic',
          }),
          signal,
        }
      );

      return (payload.results ?? [])
        .slice(0, count)
        .flatMap((result): WebSearchResult[] =>
          result.url
            ? [
                {
                  title: result.title ?? '',
                  url: result.url,
                  content: result.content,
                  publishedDate: result.published_date ?? null,
                },
              ]
            : []
        );
    },
  };
}
