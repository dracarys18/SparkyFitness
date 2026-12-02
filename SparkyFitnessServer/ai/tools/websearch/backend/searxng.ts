import { fetchJson } from '../http.js';
import type {
  SearchBackend,
  WebSearchOptions,
  WebSearchResult,
} from '../index.js';

interface SearxngResponse {
  results?: Array<{
    title?: string;
    url?: string;
    content?: string;
    publishedDate?: string | null;
  }>;
}

export class SearxngBackend implements SearchBackend {
  readonly name = 'searxng';
  private readonly base: string;

  constructor(baseUrl: string) {
    this.base = baseUrl.replace(/\/+$/, '');
  }

  async search(
    query: string,
    { count, signal }: WebSearchOptions
  ): Promise<WebSearchResult[]> {
    const url = `${this.base}/search?format=json&safesearch=1&q=${encodeURIComponent(query)}`;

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
  }
}
