/*
Playwright tests for Issue #41 (Help Request Notifications), mapped to
Help.Request.Notifications.Test.cases.docx.

Test            What it checks
TC-NOTIF-001    Help Request tab becomes active, URL is /notifications
TC-NOTIF-002    Help Request tab shows only Help Request rows (sample data)
TC-NOTIF-003    SKIPPED: empty state can't be produced (hard-coded sample data)
TC-NOTIF-004    Rows per view offers 5/10/20 and the "Showing data" text stays correct
                (the 15+ notifications scenario can't be tested with 5 sample rows)
TC-NOTIF-005    Home breadcrumb returns to the homepage
TC-NOTIF-006    Gear opens Notification Settings, back arrow returns (does not click Save)
TC-NOTIF-007    SKIPPED: needs the backend notification APIs
TC-NOTIF-008a   Logged-out visitor sees no notification data
TC-NOTIF-008b   Logged-out visitor is sent to Login
                KNOWN FAILURE: the app redirects to the home page instead
TC-NOTIF-009    375x812: no horizontal scroll, tabs and gear stay on screen

Env vars: SAAYAM_EMAIL, SAAYAM_PASSWORD (same as profile-photo.spec.js)

Run:
   npx playwright test tests/notifications.spec.js --project=chromium --workers=1 --reporter=list 2>&1 | tee log-notif-chromium.txt
   npx playwright test tests/notifications.spec.js --project=firefox --workers=1 --reporter=list 2>&1 | tee log-notif-firefox.txt
   npx playwright test tests/notifications.spec.js --project=webkit --workers=1 --reporter=list 2>&1 | tee log-notif-webkit.txt
*/

const { test, expect } = require('@playwright/test');

const NOTIF_URL = '/notifications';
const main = (page) => page.getByRole('main');
const tab = (page, name) => main(page).getByRole('button', { name, exact: true });
const rows = (page) => main(page).locator('div.divide-y > div');
const rowTitles = (page) => rows(page).locator('h3');
const gear = (page) => main(page).getByRole('button', { name: 'Notification Settings' });
const rowsSelect = (page) => page.locator('#rowsPerPage');
const showing = (page) => main(page).getByText(/showing data/i);

async function openNotifications(page) {
  const email = process.env.SAAYAM_EMAIL;
  const password = process.env.SAAYAM_PASSWORD;
  test.skip(!email || !password, 'SAAYAM_EMAIL and SAAYAM_PASSWORD are required');

  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByPlaceholder(/email/i).fill(email);
  await page.getByPlaceholder(/password/i).fill(password);
  await page.getByRole('button', { name: 'Log In', exact: true }).last().click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 30000 });

  await page.goto(NOTIF_URL, { waitUntil: 'domcontentloaded' });
  await expect(tab(page, 'Help Request')).toBeVisible({ timeout: 30000 });
}

test.describe('Help Request Notifications - Issue #41 (logged in)', () => {
  test.beforeEach(async ({ page }) => {
    await openNotifications(page);
  });

  test('TC-NOTIF-001: Help Request tab becomes active', async ({ page }) => {
    await expect(tab(page, 'All')).toHaveClass(/bg-blue-600/); // default tab
    await tab(page, 'Help Request').click();
    await expect(tab(page, 'Help Request')).toHaveClass(/bg-blue-600/);
    await expect(tab(page, 'Help Request')).toHaveClass(/text-white/);
    await expect(tab(page, 'All')).not.toHaveClass(/bg-blue-600/);
    await expect(page).toHaveURL(/\/notifications$/);
  });

  test('TC-NOTIF-002: Only Help Request rows under Help Request tab', async ({ page }) => {
    // The All tab has mixed types, so the filter has something to remove
    await expect(rowTitles(page).filter({ hasText: 'Volunteer Match' })).not.toHaveCount(0);

    await tab(page, 'Help Request').click();
    await expect(rows(page)).not.toHaveCount(0);
    for (const title of await rowTitles(page).allTextContents()) {
      expect(title.trim()).toBe('Help Request');
    }
  });

  test.skip('TC-NOTIF-003: Empty state shows "Showing data 0-0 of 0 entries"', async () => {
    // Blocked: every account gets the same hard-coded sample notifications.
  });

  test('TC-NOTIF-004: Rows per view options and entry count text', async ({ page }) => {
    await expect(rowsSelect(page).locator('option')).toHaveText(['5 rows', '10 rows', '20 rows']);
    for (const size of ['10', '20', '5']) {
      await rowsSelect(page).selectOption(size);
      const count = await rows(page).count();
      expect(count).toBeLessThanOrEqual(Number(size));
      await expect(showing(page)).toContainText(new RegExp(`1-${count} of \\d+ entries`));
    }
  });

  test('TC-NOTIF-005: Home breadcrumb returns to homepage', async ({ page }) => {
    await page.getByRole('link', { name: 'Home', exact: true }).first().click();
    await expect(page).toHaveURL((url) => url.pathname === '/' || url.pathname === '/dashboard');
  });

  test('TC-NOTIF-006: Gear opens Notification Settings', async ({ page }) => {
    await gear(page).click();
    await expect(page.getByRole('heading', { name: 'Notification Settings' })).toBeVisible();
    await expect(page.getByRole('switch', { name: 'Email Notifications' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();

    await main(page).getByRole('button', { name: /back/i }).click();
    await expect(tab(page, 'Help Request')).toBeVisible();
  });

  test.skip('TC-NOTIF-007: New notification appears without refresh', async () => {
    // Blocked: backend notification APIs are not delivered.
  });
});

test.describe('Help Request Notifications - Issue #41 (logged out)', () => {
  test('TC-NOTIF-008a: Logged-out visitor sees no notification data', async ({ page }) => {
    await page.goto(NOTIF_URL, { waitUntil: 'domcontentloaded' });
    await expect(page).not.toHaveURL(/\/notifications/, { timeout: 30000 });
    await expect(page.getByText('Logistic help request near you')).toHaveCount(0);
  });

  test('TC-NOTIF-008b: Logged-out visitor is redirected to Login', async ({ page }) => {
    // Known failure (QA finding): the app redirects to "/" instead of /login.
    await page.goto(NOTIF_URL, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('Help Request Notifications - Issue #41 (mobile)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('TC-NOTIF-009: No horizontal clipping at 375x812', async ({ page }) => {
    await openNotifications(page);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);

    const controls = [
      tab(page, 'All'),
      tab(page, 'Volunteer Match'),
      tab(page, 'Help Request'),
      gear(page),
    ];
    for (const control of controls) {
      const box = await control.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(375);
    }
  });
});
