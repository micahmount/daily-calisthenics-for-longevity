import { defineConfig, devices } from '@playwright/test';

// Every phone gets the view tests. How the app behaves is tested once per browser engine: Chrome and Safari's WebKit.
const phone = (name, device, all) => ({ name, use: devices[device], ...(!all && { testMatch: 'views.spec.mjs' }) });
export default defineConfig({
  testDir: 'test',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? '100%' : undefined,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: { trace: 'retain-on-failure' },
  projects: [
    phone('android', 'Pixel 10', true),
    phone('android-small', 'Galaxy S9+'),
    phone('android-sideways', 'Pixel 10 landscape'),
    phone('iphone', 'iPhone 17', true),
    phone('iphone-small', 'iPhone SE'),
    phone('iphone-sideways', 'iPhone 17 landscape')
  ]
});
