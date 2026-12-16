import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { application, capturedAt, offer, personaFixtureResponse } from './fixtures/persona-interface.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || path.join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = new URL(process.argv[2] || 'http://localhost:3000');
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', reducedMotion: 'reduce' });
const upcoming = { ...application, id: 'later', mission: offer, missionId: offer.id, status: 'ACCEPTED', conversation: null };
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.clock.setFixedTime(new Date(capturedAt));
page.setDefaultTimeout(10000);
await page.route('**/*', async route => {
  const request = route.request();
  const url = new URL(request.url());
  if (url.pathname.startsWith('/api/') || url.port === '4000') {
    const endpoint = url.pathname.replace(/^\/api/, '');
    if (request.method() !== 'GET') return route.abort();
    const response = personaFixtureResponse(endpoint, 'GET', 'candidate', 'mission');
    if (response?.eventStream) return route.fulfill({ contentType: 'text/event-stream', body: ': fixture\n\n' });
    if (endpoint === '/me/applications') return route.fulfill({ json: [application, upcoming] });
    if (endpoint === '/me/dashboard') return route.fulfill({ json: { ...response.data, applications: [application, upcoming] } });
    return response ? route.fulfill({ json: response.data }) : route.fulfill({ status: 404, json: {} });
  }
  return url.origin === base.origin ? route.continue() : route.abort();
});

async function visit(pathname) {
  await page.goto(new URL(pathname, base).href);
  await page.locator('.workspace-design').waitFor();
  await page.evaluate(() => document.fonts.ready);
}

try {
  await visit('/app/dashboard');
  const week = page.getByRole('region', { name: 'Agenda' });
  await week.getByText(offer.title, { exact: true }).waitFor();
  assert.equal(await week.getByRole('button', { name: /mission/ }).count(), 7);
  for (let i = 0; i < 3; i++) await week.getByRole('button', { name: 'Semaine suivante' }).tap();
  await week.getByRole('button', { name: /lundi 12 octobre, 1 mission/ }).tap();
  assert.equal(await week.getByRole('link', { name: new RegExp(offer.title) }).getAttribute('href'), '/app/missions/preview-offer');
  await week.getByRole('button', { name: /dimanche 18 octobre/ }).tap();
  await week.getByText('Aucune mission ce jour.').waitFor();
  await week.getByRole('button', { name: 'Aujourd’hui' }).tap();
  assert.ok(await week.getByRole('button', { name: 'Semaine précédente' }).isDisabled());
  await page.getByRole('link', { name: 'Suivre mes missions' }).tap();
  await page.waitForURL('**/app/current-missions');
  await page.locator('.mission-picker select').selectOption(application.id);
  await page.locator('.mission-picker select').selectOption(upcoming.id);
  await page.locator('.mission-folio-command').getByText(offer.title, { exact: true }).waitFor();
  const tabs = page.getByRole('tablist');
  assert.ok(await tabs.evaluate(el => [...el.children].every(child => child.getBoundingClientRect().right <= innerWidth && child.scrollWidth <= child.clientWidth + 1)));
  await tabs.getByRole('tab').first().press('End');
  assert.equal(await tabs.getByRole('tab').last().getAttribute('aria-selected'), 'true');
  await page.reload();
  await tabs.getByRole('tab', { name: /Rémunération/, selected: true }).waitFor();
  assert.equal(await page.locator('.mission-picker select').inputValue(), upcoming.id);
  await visit('/app/profile');
  await page.getByText('Photo de profil', { exact: true }).tap();
  await page.locator('.profile-disclosure input').setInputFiles({ name: 'test.txt', mimeType: 'text/plain', buffer: Buffer.from('test') });
  await page.getByText(/Choisissez un fichier JPG/).waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS upcoming dates, week navigation, multiple missions, keyboard, refresh and avatar validation');
} finally {
  await browser.close();
}
