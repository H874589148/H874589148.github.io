import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.map-loading')).toHaveCount(0);
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
});

test('真实地图、两作层级与 DLC 禁用状态', async ({ page }, testInfo) => {
  await expect(page.locator('.leaflet-map')).toBeVisible();
  await expect(page.locator('.marker-canvas')).toBeVisible();
  await expect(page.locator('.layer-glyph svg')).toHaveCount(3);
  await expect(page.locator('.layer-glyph')).toHaveText(['', '', '']);
  await expect(page.locator('.map-loading')).toHaveCount(0);
  await expect(page.locator('.region-tray summary')).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath('三层图标与中文地名.png') });
  await page.locator('.layer-stack button').nth(0).click();
  await expect(page.locator('.layer-stack button').nth(0)).toHaveClass(/active/);
  await page.getByRole('button', { name: '旷野之息', exact: true }).click();
  await expect(page.locator('.layer-stack button').nth(0)).toBeDisabled();
  await expect(page.locator('.layer-stack button').nth(1)).toBeEnabled();
  await expect(page.locator('.layer-stack button').nth(2)).toBeDisabled();
  const filter = page.locator('.filter-panel');
  if (!await filter.isVisible()) await page.locator('.filter-fab').click();
  await expect(page.getByText('本作无此收集系统', { exact: true })).toBeVisible();
  await expect(page.getByText('120 本体＋16 DLC', { exact: true })).toBeVisible();
  await page.getByText('包含 DLC 内容', { exact: true }).click();
  await expect(page.locator('.dlc-section input')).toBeChecked();
});

test('七类设施独立显隐、旧状态保存与两作可用范围', async ({ page }, testInfo) => {
  await expect(page.locator('.region-loading')).toHaveCount(0);
  if (!await page.locator('.filter-panel').isVisible()) await page.locator('.filter-fab').click();
  const canvas = page.locator('.marker-canvas');
  const initial = Number(await canvas.getAttribute('data-marker-count'));
  const towers = page.getByRole('checkbox', { name: '显示鸟望台', exact: true });
  await towers.check();
  await expect.poll(async () => Number(await canvas.getAttribute('data-marker-count'))).toBeGreaterThan(initial);
  await towers.uncheck();
  await expect.poll(async () => Number(await canvas.getAttribute('data-marker-count'))).toBe(initial);
  for (const name of ['显示鸟望台', '显示洞窟', '显示左纳乌装置制造机', '显示古代研究所', '显示村庄与驿站', '显示商店', '显示深穴']) {
    await page.getByRole('checkbox', { name, exact: true }).check();
  }
  await expect.poll(async () => Number(await canvas.getAttribute('data-marker-count'))).toBeGreaterThan(initial + 20);
  await expect.poll(() => page.evaluate(() => {
    const filters = JSON.parse(localStorage.getItem('zelda-pad:v1:state') ?? '{}').filters?.totk ?? {};
    return ['skyviewTower', 'cave', 'dispenser', 'techLab', 'village', 'shop', 'chasm']
      .every((category) => filters[category] === true);
  })).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('七类设施与原对象地图图标.png') });
  await page.reload();
  await expect(page.locator('.map-loading')).toHaveCount(0);
  const filterButton = page.locator('.filter-fab');
  await expect(filterButton).toBeVisible();
  if (await filterButton.getAttribute('aria-expanded') !== 'true') await filterButton.click();
  await expect(page.locator('.filter-panel')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '显示深穴', exact: true })).toBeChecked();
  await page.getByRole('button', { name: '旷野之息', exact: true }).click();
  for (const name of ['显示洞窟', '显示左纳乌装置制造机', '显示深穴']) await expect(page.getByRole('checkbox', { name, exact: true })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: '显示希卡塔', exact: true })).toBeEnabled();
  await expect(page.getByRole('checkbox', { name: '显示古代研究所', exact: true })).toBeEnabled();
});

test('拖拽不会误触发点击缩放', async ({ page, isMobile }) => {
  test.skip(Boolean(isMobile), '桌面鼠标拖拽测试');
  const before = await page.locator('.coordinates span').last().textContent();
  const bounds = await page.locator('.leaflet-map').boundingBox();
  if (!bounds) throw new Error('地图没有尺寸');
  const x = bounds.x + bounds.width * 0.55;
  const y = bounds.y + bounds.height * 0.55;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 140, y + 70, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(page.locator('.coordinates span').last()).toHaveText(before ?? '');
});

test('搜索定位呀哈哈后，单击地图图标可保存发现状态', async ({ page, isMobile }) => {
  test.skip(Boolean(isMobile), '桌面精确命中测试');
  await page.getByRole('button', { name: '全局搜索', exact: true }).click();
  await page.getByRole('searchbox', { name: '全局搜索关键词' }).fill('Korok');
  const result = page.locator('.search-results button').filter({ hasText: '呀哈哈' }).first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page.locator('.marker-detail')).toBeVisible();
  await page.getByRole('button', { name: '关闭点位详情' }).click();
  await page.waitForTimeout(800);
  const bounds = await page.locator('.leaflet-map').boundingBox();
  if (!bounds) throw new Error('地图没有尺寸');
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await expect(page.locator('.action-toast')).toContainText('已标记为发现');
  await page.waitForTimeout(350);
  const discovered = await page.evaluate(() => JSON.parse(localStorage.getItem('zelda-pad:v1:state') ?? '{}').discovered?.totk ?? []);
  expect(discovered.length).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator('.map-loading')).toHaveCount(0);
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('zelda-pad:v1:state') ?? '{}').discovered?.totk ?? []);
  expect(restored).toEqual(discovered);
});

test('键盘缩放、层级切换与操作帮助', async ({ page, isMobile }) => {
  test.skip(Boolean(isMobile), '桌面键盘测试');
  await expect(page.locator('.coordinates span').last()).toHaveText('缩放 3');
  await page.keyboard.press('Equal');
  await expect(page.locator('.coordinates span').last()).toHaveText('缩放 4');
  await page.keyboard.press('1');
  await expect(page.locator('.layer-stack button').nth(0)).toHaveClass(/active/);
  await page.keyboard.press('2');
  await expect(page.locator('.layer-stack button').nth(1)).toHaveClass(/active/);
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: '调查终端操作说明' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
