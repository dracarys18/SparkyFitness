import { fetchJson } from '../http.js';
import type {
  SearchBackend,
  WebSearchOptions,
  WebSearchResult,
} from '../index.js';

interface TavilyResponse {
  results?: Array<{
    title?: string;
    url?: string;
    content?: string;
    raw_content?: string | null;
    published_date?: string | null;
  }>;
}

export class TavilyBackend implements SearchBackend {
  readonly name = 'tavily';

  constructor(private readonly apiKey: string) {}

  async search(
    query: string,
    { count, signal }: WebSearchOptions
  ): Promise<WebSearchResult[]> {
    const payload = await fetchJson<TavilyResponse>(
      'https://api.tavily.com/search',
      'tavily',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: this.apiKey,
          query,
          max_results: count,
          search_depth: 'basic',
          include_raw_content: 'markdown',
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
                content: result.raw_content || result.content,
                publishedDate: result.published_date ?? null,
              },
            ]
          : []
      );
  }
}
