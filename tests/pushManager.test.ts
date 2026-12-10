import { afterEach, expect, it, vi } from 'vitest';
import { PushNotificationManager } from '../src/core/pushManager';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('allows local cleanup when browser push never responds', async () => {
  vi.useFakeTimers();
  const getRegistration = vi.fn(() => new Promise<ServiceWorkerRegistration>(() => {}));
  const fetch = vi.fn();
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration } });
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('localStorage', { getItem: () => null });

  const cleanup = PushNotificationManager.disable([{ id: 'synthetic', passcode: 'synthetic' }]);
  await vi.advanceTimersByTimeAsync(2000);

  await expect(cleanup).resolves.toBeUndefined();
  expect(getRegistration).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});
