import { describe, expect, it } from 'vitest';
import { resolveTitle, titleFromContent } from './titleFallback';

describe('titleFromContent', () => {
  it('takes the first non-empty line', () => {
    expect(titleFromContent('\n\n  Họp giao ban sáng thứ 2  \nChi tiết...')).toBe('Họp giao ban sáng thứ 2');
  });

  it('strips markdown marks and skips image-only lines', () => {
    expect(titleFromContent('![ảnh](https://x/y.png)\n## **Bài học** về [React](https://react.dev)')).toBe(
      'Bài học về React',
    );
    expect(titleFromContent('- [ ] Gọi khách hàng')).toBe('Gọi khách hàng');
    expect(titleFromContent('---\n1. Bước một')).toBe('Bước một');
  });

  it('shortens long lines at a word boundary', () => {
    const long = 'từ '.repeat(80).trim();
    const title = titleFromContent(long);
    expect(title.length).toBeLessThanOrEqual(120);
    expect(title.endsWith('…')).toBe(true);
    expect(title).not.toMatch(/ …$/);
  });

  it('returns empty when there is nothing readable', () => {
    expect(titleFromContent('')).toBe('');
    expect(titleFromContent(undefined)).toBe('');
    expect(titleFromContent('\n  \n![](a.png)')).toBe('');
  });
});

describe('resolveTitle', () => {
  it('keeps a typed title', () => {
    expect(resolveTitle('  Tiêu đề  ', 'Nội dung')).toBe('Tiêu đề');
  });

  it('falls back to the first line of content', () => {
    expect(resolveTitle('   ', 'Dòng đầu\nDòng hai')).toBe('Dòng đầu');
  });
});
