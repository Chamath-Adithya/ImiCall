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
  vi.stubGlobal('window', { Notification: { permission: 'granted' } });
  vi.stubGlobal('Notification', window.Notification);
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration } });
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('localStorage', { getItem: () => null });

  const cleanup = PushNotificationManager.disable([{ id: 'synthetic', passcode: 'synthetic' }]);
  await vi.advanceTimersByTimeAsync(2000);

  await expect(cleanup).resolves.toBeUndefined();
  expect(getRegistration).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});

it('does not call the browser push backend without notification permission', async () => {
  const getRegistration = vi.fn();
  vi.stubGlobal('window', { Notification: { permission: 'default' } });
  vi.stubGlobal('Notification', window.Notification);
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration } });
  vi.stubGlobal('localStorage', { getItem: () => null });

  await PushNotificationManager.disable([{ id: 'synthetic', passcode: 'synthetic' }]);

  expect(getRegistration).not.toHaveBeenCalled();
});
