import { describe, it, expect } from 'vitest';
import { GET } from './health';

describe('api/health', () => {
  it('responde 200 con json conteniendo ok: true y ts válido', async () => {
    const res = await (GET as Function)({} as any);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json');

    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(typeof body.ts).toBe('string');
    expect(new Date(body.ts).getTime()).not.toBeNaN();
  });
});
