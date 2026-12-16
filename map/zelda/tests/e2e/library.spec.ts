import { expect, test } from '@playwright/test';

test('两作图鉴数量、搜索和懒加载图片', async ({ page }, testInfo) => {
  await page.goto('/#/compendium');
  await expect(page.getByRole('heading', { name: '海拉鲁图鉴', exact: true })).toBeVisible();
  await expect(page.locator('.compendium-card')).toHaveCount(60);
  await expect(page.locator('.compendium-card img').first()).toHaveAttribute('loading', 'lazy');
  await page.getByRole('searchbox', { name: '搜索海拉鲁图鉴' }).fill('苹果');
  await expect(page.locator('.compendium-card h2')).toHaveText(['苹果', '金苹果']);
  await page.getByRole('searchbox', { name: '搜索海拉鲁图鉴' }).fill('Apple');
  await expect(page.locator('.compendium-card')).toHaveCount(2);
  await expect(page.locator('.compendium-card h2')).toHaveText(['苹果', '金苹果']);
  await page.locator('.compendium-card').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '苹果', exact: true })).toBeVisible();
  await expect(page.locator('.compendium-detail-image img')).toBeVisible();
  await expect(page.locator('.compendium-detail > .english-name')).toHaveText('Apple');
  await page.locator('.english-reference summary').click();
  await expect(page.locator('.english-reference p')).toContainText('fruit');
  await page.locator('.translation-note summary').click();
  await expect(page.locator('.translation-note')).toContainText('游戏中文文本（社区转储）');
  await expect(page.locator('.compendium-detail-image img')).toHaveJSProperty('naturalWidth', 280);
  await expect(page.locator('.compendium-detail-image img')).toHaveAttribute('src', /\.webp$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('中文图鉴详情.png') });
  await page.getByRole('button', { name: '关闭对话框' }).click();
  await page.getByRole('button', { name: '旷野之息', exact: true }).click();
  await expect(page.locator('.library-hero')).toContainText('385（本体）');
  await page.locator('.dlc-toggle input').check();
  await expect(page.locator('.library-hero')).toContainText('389（含 DLC）');
});

test('人物剧透、来源台账和全局搜索跳转', async ({ page }) => {
  await page.goto('/#/characters');
  await expect(page.locator('.character-card').first()).toBeVisible();
  await expect(page.locator('.spoiler-banner')).toContainText('已开启');
  await page.locator('.character-card').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.quest-links button').first()).toContainText('寻找塞尔达');
  await expect(page.locator('.quest-links button small').first()).toHaveText('Find Princess Zelda');
  await expect(page.locator('.spoiler-cover')).toBeVisible();
  await page.getByRole('button', { name: '关闭对话框' }).click();
  await page.goto('/#/sources');
  await expect(page.locator('.source-card')).toHaveCount(10);
  await expect(page.locator('.fan-work-notice')).toContainText('非官方、非商业');
});

test('手机端导航、筛选抽屉及 44px 触控目标', async ({ page, isMobile }) => {
  test.skip(!isMobile, '仅手机项目');
  await page.goto('/#/');
  await expect(page.locator('.map-loading')).toHaveCount(0);
  await expect(page.locator('.mobile-nav')).toBeVisible();
  const sizes = await page.locator('.zoom-stack button').evaluateAll((buttons) => buttons.map((button) => {
    const rect = button.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }));
  for (const size of sizes) {
    expect(size.width).toBeGreaterThanOrEqual(44);
    expect(size.height).toBeGreaterThanOrEqual(44);
  }
  await page.locator('.filter-fab').click();
  await expect(page.locator('.filter-panel')).toBeVisible();
  await page.getByRole('button', { name: '关闭筛选' }).click();
  await page.locator('.mobile-nav a[href="#/compendium"]').click();
  await expect(page.getByRole('heading', { name: '海拉鲁图鉴', exact: true })).toBeVisible();
  await page.locator('.mobile-nav a[href="#/"]').click();
  await expect(page.locator('.leaflet-map')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
