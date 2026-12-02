import { createOpenAI } from '@ai-sdk/openai';
import type { Tool } from 'ai';

export interface SearchCapabilityContext {
  serviceType: string;
  modelName: string;
  apiKey?: string | null;
  nativeSearch?: boolean;
}

export type NativeSearchCapability = (
  ctx: SearchCapabilityContext
) => Tool | null;

export const NATIVE_SEARCH_CAPABILITIES: Record<
  string,
  NativeSearchCapability
> = {
  openai: ({ apiKey }) =>
    createOpenAI({ apiKey: apiKey ?? undefined }).tools.webSearch({
      searchContextSize: 'high',
    }),
};
