import { lookup as dnsLookup } from 'node:dns';
import type { LookupAddress } from 'node:dns';
import type { LookupFunction } from 'node:net';
import { Agent, request } from 'undici';
import { DEFAULTS } from './config.js';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);
const MAX_REDIRECTS = 3;

const PRIVATE_V4 = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^198\.(1[89])\./,
  /^2(2[4-9]|3\d|4\d|5[0-5])\./,
];

export function isPrivateAddress(address: string): boolean {
  const value = address.trim().toLowerCase();

  if (value === '::' || value === '::1') return true;
  if (/^(fc|fd|fe8|fe9|fea|feb)/.test(value)) return true;
  if (value.startsWith('::ffff:')) {
    return isPrivateAddress(value.slice('::ffff:'.length));
  }

  return PRIVATE_V4.some((pattern) => pattern.test(value));
}

const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(
    hostname,
    { ...options, all: true },
    (error, addresses: LookupAddress[]) => {
      if (error) {
        callback(error, '', 0);
        return;
      }
      if (addresses.length === 0) {
        callback(new Error(`${hostname} did not resolve`), '', 0);
        return;
      }
      if (addresses.some((entry) => isPrivateAddress(entry.address))) {
        callback(new Error(`${hostname} resolves to a private address`), '', 0);
        return;
      }
      if (options.all) {
        callback(null, addresses);
        return;
      }
      callback(null, addresses[0].address, addresses[0].family);
    }
  );
};

const agent = new Agent({ connect: { lookup: guardedLookup } });

export function extractText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<template[\s\S]*?<\/template>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|section|article|main|li|tr|h[1-6]|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&(nbsp|amp|quot|lt|gt|#39|apos);/gi, (match) => {
      switch (match.toLowerCase()) {
        case '&nbsp;':
          return ' ';
        case '&amp;':
          return '&';
        case '&quot;':
          return '"';
        case '&lt;':
          return '<';
        case '&gt;':
          return '>';
        default:
          return "'";
      }
    })
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function checkUrl(raw: string): URL {
  const url = new URL(raw);
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new Error(`refusing ${url.protocol} url`);
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isPrivateAddress(host)) {
    throw new Error(`refusing private host ${host}`);
  }
  return url;
}

export interface FetchPageOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  maxBytes?: number;
  maxChars?: number;
}

export async function fetchPageText(
  rawUrl: string,
  options: FetchPageOptions = {}
): Promise<string | null> {
  const timeoutMs = options.timeoutMs ?? DEFAULTS.pageTimeoutMs;
  const maxBytes = options.maxBytes ?? DEFAULTS.pageMaxBytes;
  const maxChars = options.maxChars ?? DEFAULTS.pageMaxChars;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const abort = () => controller.abort();
  options.signal?.addEventListener('abort', abort, { once: true });

  try {
    let current = checkUrl(rawUrl);

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const response = await request(current, {
        method: 'GET',
        dispatcher: agent,
        signal: controller.signal,
        headers: {
          'User-Agent': 'SparkyFitness/1.0 (+nutrition lookup)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
          'Accept-Language': 'en',
        },
      });

      const location = response.headers.location;
      if (response.statusCode >= 300 && response.statusCode < 400 && location) {
        await response.body.dump();
        current = checkUrl(new URL(String(location), current).toString());
        continue;
      }

      if (response.statusCode !== 200) {
        await response.body.dump();
        return null;
      }

      const contentType = String(
        response.headers['content-type'] ?? ''
      ).toLowerCase();
      if (
        !contentType.includes('text/html') &&
        !contentType.includes('text/plain') &&
        !contentType.includes('application/xhtml')
      ) {
        await response.body.dump();
        return null;
      }

      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of response.body) {
        const buffer = Buffer.from(chunk);
        size += buffer.length;
        if (size > maxBytes) {
          response.body.destroy();
          break;
        }
        chunks.push(buffer);
      }

      const text = extractText(Buffer.concat(chunks).toString('utf8'));
      return text ? text.slice(0, maxChars) : null;
    }

    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}
