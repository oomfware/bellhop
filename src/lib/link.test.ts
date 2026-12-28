import { expect, it } from 'vitest';

import { isWebLink } from './link.ts';

it('accepts only complete web links', () => {
	expect(isWebLink('https://example.com/a?b#c')).toBe(true);
	expect(isWebLink('HTTP://example.com')).toBe(true);
	expect(isWebLink('example.com')).toBe(false);
	expect(isWebLink('https://')).toBe(false);
	expect(isWebLink('file:///etc/passwd')).toBe(false);
	expect(isWebLink('javascript:alert(1)')).toBe(false);
	expect(isWebLink('--profile')).toBe(false);
});
