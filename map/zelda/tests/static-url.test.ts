import { describe, expect, it } from 'vitest';
import { staticUrl } from '../src/services/static-url';

describe('静态资源 URL', () => {
  it('适配根路径、仓库子路径和相对构建 base', () => {
    expect(staticUrl('/data/totk/quests.json', '/')).toBe('/data/totk/quests.json');
    expect(staticUrl('/data/totk/quests.json', '/repo/map/zelda/dist/')).toBe('/repo/map/zelda/dist/data/totk/quests.json');
    expect(staticUrl('/data/totk/quests.json', './')).toBe('./data/totk/quests.json');
  });

  it('规范化 base 与资源路径之间的斜杠', () => {
    expect(staticUrl('assets/icons/shrine.svg', '/repo')).toBe('/repo/assets/icons/shrine.svg');
    expect(staticUrl('/assets/icons/shrine.svg', '/repo/')).toBe('/repo/assets/icons/shrine.svg');
  });

  it('保留完整外部 URL、协议相对 URL 和数据 URL', () => {
    for (const url of ['https://example.com/a.webp', 'http://example.com/a.webp', '//cdn.example.com/a.webp', 'data:image/webp;base64,AA==']) {
      expect(staticUrl(url, '/repo/')).toBe(url);
    }
  });
});
