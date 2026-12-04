import { describe, expect, it } from 'vitest';
import { getSystemPrompt, todayLabel } from '../services/chatService.js';
import { todayInZone } from '@workspace/shared';

describe('system prompt date', () => {
  it('spells out the weekday, month and zone', () => {
    const label = todayLabel('Asia/Kolkata');
    const day = todayInZone('Asia/Kolkata');

    expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(label).toContain('Asia/Kolkata');
    expect(label).toMatch(
      /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/
    );
    expect(label).toContain(String(Number(day.slice(0, 4))));
  });

  it('puts that date into the prompt with an instruction not to use training data', () => {
    for (const profile of ['core', 'full'] as const) {
      const prompt = getSystemPrompt('Asia/Kolkata', '', profile);
      expect(prompt).toContain(todayLabel('Asia/Kolkata'));
      expect(prompt).toContain('never from your training data');
    }
  });
});
