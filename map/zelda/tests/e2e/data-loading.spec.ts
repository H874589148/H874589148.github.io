import { expect, test } from '@playwright/test';

test('首屏按视野加载区域分块，搜索时才读取完整索引和图鉴', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const firstRegionRequest = page.waitForRequest('**/data/totk/regions/**');
  await page.goto('/#/');
  await firstRegionRequest;
  await expect(page.locator('.map-loading')).toHaveCount(0);
  await expect(page.locator('.region-loading')).toHaveCount(0);
  expect(requests.some((url) => url.includes('/data/totk/marker-regions.json'))).toBe(true);
  expect(requests.some((url) => url.includes('/data/totk/quests.json'))).toBe(true);
  expect(requests.some((url) => url.includes('/data/totk/regions/'))).toBe(true);
  expect(requests.some((url) => url.includes('/data/totk/markers.json'))).toBe(false);
  expect(requests.some((url) => url.includes('/data/totk/compendium.json'))).toBe(false);
  const initialRegionRequests = requests.filter((url) => url.includes('/data/totk/regions/')).length;

  await page.getByRole('button', { name: '全局搜索', exact: true }).click();
  await expect(page.locator('.search-results button').first()).toBeVisible();
  expect(requests.filter((url) => url.includes('/data/totk/regions/')).length).toBeGreaterThan(initialRegionRequests);
  expect(requests.some((url) => url.includes('/data/totk/compendium.json'))).toBe(true);
  expect(requests.some((url) => url.includes('/data/totk/markers.json'))).toBe(false);
});

test('点位清单断网时显示错误，恢复后可重试', async ({ page }) => {
  await page.route('**/data/totk/marker-regions.json', (route) => route.abort('failed'));
  await page.goto('/#/');
  await expect(page.locator('.map-error')).toBeVisible();
  await expect(page.locator('.map-error')).toContainText('地图资源未能加载');
  await page.unroute('**/data/totk/marker-regions.json');
  await page.getByRole('button', { name: '重新读取' }).click();
  await expect(page.locator('.map-error')).toHaveCount(0);
  await expect(page.locator('.map-loading')).toHaveCount(0);
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
});
