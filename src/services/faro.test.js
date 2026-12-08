import { initFaro, traceHeaderOrigins } from './faro';

describe('faro', () => {
  it('builds origin regexes for trace-header propagation', () => {
    const [api, agent] = traceHeaderOrigins([
      'https://api.wakilibot.com',
      'https://agent.wakilibot.com/health',
      undefined,
      'not a url',
    ]);
    expect(api.test('https://api.wakilibot.com/complaints')).toBe(true);
    expect(agent.test('https://agent.wakilibot.com/agents/conversations')).toBe(true);
    expect(api.test('https://api.wakilibot.com.evil.example/x')).toBe(false);
    expect(api.test('https://api.wakilibot.com')).toBe(true);
    expect(api.test('https://evil.example/?u=https://api.wakilibot.com')).toBe(false);
    expect(traceHeaderOrigins([undefined, 'not a url'])).toEqual([]);
  });

  it('is a no-op without REACT_APP_FARO_URL', () => {
    delete process.env.REACT_APP_FARO_URL;
    expect(initFaro({ appName: 'web' })).toBeNull();
  });
});
