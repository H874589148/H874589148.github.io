import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

async function openSettings(page: Page, isMobile?: boolean): Promise<void> {
  if (isMobile) await page.locator('.mobile-nav button').filter({ hasText: '设置' }).click();
  else await page.getByRole('button', { name: '设置与进度备份', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

test('进度备份导入导出、损坏文件保护和分游戏重置', async ({ page, isMobile }) => {
  await page.goto('/#/');
  await openSettings(page, isMobile);
  const state = {
    schemaVersion: 1,
    game: 'botw',
    views: {
      totk: { center: [0, 0], zoom: 3, layer: 'surface' },
      botw: { center: [100, 200], zoom: 4, layer: 'surface' },
    },
    filters: {
      totk: { shrine: true, korok: true, mainQuest: false, sideAdventure: false, sideQuest: false, shrineQuest: false, dragonTear: false },
      botw: { shrine: true, korok: true, mainQuest: false, sideAdventure: false, sideQuest: false, shrineQuest: false, dragonTear: false },
    },
    dlc: { totk: false, botw: true },
    discoveryFilter: 'all',
    allMarkersHidden: false,
    spoilersHidden: true,
    reducedMotion: true,
    discovered: { totk: ['backup-totk'], botw: ['backup-botw'] },
  };
  await page.locator('input[type="file"]').setInputFiles({
    name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(state)),
  });
  await expect(page.locator('.success-state')).toContainText('备份已导入');
  await expect(page.locator('.backup-counts')).toContainText('王国之泪 1 条记录');
  await expect(page.locator('.backup-counts')).toContainText('旷野之息 1 条记录');
  await expect(page.getByRole('button', { name: '旷野之息', exact: true })).toHaveAttribute('aria-pressed', 'true');

  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出 JSON 备份' }).click();
  const download = await downloadEvent;
  const exported = JSON.parse(await readFile((await download.path())!, 'utf8'));
  expect(exported.schemaVersion).toBe(1);
  expect(exported.application).toBe('zelda-purah-pad');
  expect(exported.discovered).toEqual({ totk: ['backup-totk'], botw: ['backup-botw'] });

  await page.locator('input[type="file"]').setInputFiles({
    name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"schemaVersion":1}'),
  });
  await expect(page.locator('.error-state')).toContainText('导入失败');
  await expect(page.locator('.backup-counts')).toContainText('王国之泪 1 条记录');

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '重置旷野之息', exact: true }).click();
  await expect(page.locator('.backup-counts')).toContainText('王国之泪 1 条记录');
  await expect(page.locator('.backup-counts')).toContainText('旷野之息 0 条记录');
  await expect.poll(() => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('zelda-pad:v1:state') ?? '{}');
    return saved.discovered?.totk?.length === 1 && saved.discovered?.botw?.length === 0;
  })).toBe(true);

  await page.getByRole('button', { name: '关闭对话框' }).click();
  await page.reload();
  await openSettings(page, isMobile);
  await expect(page.locator('.backup-counts')).toContainText('王国之泪 1 条记录');
  await expect(page.locator('.backup-counts')).toContainText('旷野之息 0 条记录');
});
