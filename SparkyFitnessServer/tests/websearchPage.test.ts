import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  extractText,
  fetchPageText,
  isPrivateAddress,
} from '../ai/tools/websearch/page.js';
import { SearxngBackend } from '../ai/tools/websearch/backend/searxng.js';
import { buildWebFetchTool } from '../ai/tools/websearch/index.js';

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.0.179',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    '::',
    'fd00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
  ])('blocks %s', (address) => {
    expect(isPrivateAddress(address)).toBe(true);
  });

  it.each([
    '8.8.8.8',
    '1.1.1.1',
    '172.32.0.1',
    '100.63.255.255',
    '2001:4860:4860::8888',
  ])('allows %s', (address) => {
    expect(isPrivateAddress(address)).toBe(false);
  });
});

describe('extractText', () => {
  it('drops scripts, styles and markup', () => {
    const html = `<html><head><style>.a{color:red}</style></head>
      <body><script>alert('x')</script><h1>Protein</h1><p>20&nbsp;g per serving</p></body></html>`;

    expect(extractText(html)).toBe('Protein\n20 g per serving');
  });

  it('decodes numeric entities', () => {
    expect(extractText('<p>2&#215;3 &#x2192; ok</p>')).toBe('2×3 → ok');
  });
});

describe('fetchPageText', () => {
  it('refuses loopback and non-http urls', async () => {
    await expect(fetchPageText('http://127.0.0.1/admin')).resolves.toBeNull();
    await expect(fetchPageText('file:///etc/passwd')).resolves.toBeNull();
    await expect(
      fetchPageText('http://169.254.169.254/latest/meta-data')
    ).resolves.toBeNull();
  });
});

describe('web_fetch tool', () => {
  const opts = { toolCallId: 'call-1', messages: [] } as never;

  it('refuses a url that is not http(s)', async () => {
    const result = await buildWebFetchTool().execute!(
      { url: 'file:///etc/passwd' } as never,
      opts
    );

    expect(String(result)).toContain('url');
  });

  it('reports a page it cannot read instead of failing the turn', async () => {
    const result = await buildWebFetchTool().execute!(
      { url: 'http://127.0.0.1/admin' } as never,
      opts
    );

    expect(result).toBe('Could not read that page.');
  });
});

describe('SearxngBackend', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('maps searxng results to snippets without fetching pages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              results: [
                {
                  title: 'Chicken breast',
                  url: 'https://example.com/chicken',
                  content: 'high protein',
                },
                { title: 'No url' },
              ],
            }),
            {
              headers: { 'content-type': 'application/json' },
            }
          )
      )
    );

    const backend = new SearxngBackend('http://searxng:8080');
    const results = await backend.search('chicken protein', { count: 3 });

    expect(results).toEqual([
      {
        title: 'Chicken breast',
        url: 'https://example.com/chicken',
        content: 'high protein',
        publishedDate: null,
      },
    ]);
  });
});
