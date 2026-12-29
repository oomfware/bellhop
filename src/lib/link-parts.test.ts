import { expect, it } from 'vitest';

import { splitLink } from './link-parts.ts';

it('separates the domain from the rest of the link', () => {
	expect(splitLink('https://bsky.kelinci.net/a?b#c')).toEqual({
		prefix: 'bsky.',
		domain: 'kelinci.net',
		suffix: '/a?b#c',
	});
	expect(splitLink('https://www.bbc.co.uk/')).toEqual({ prefix: 'www.', domain: 'bbc.co.uk', suffix: '' });
	expect(splitLink('HTTPS://Google.COM')).toEqual({ prefix: '', domain: 'google.com', suffix: '' });
});

it('shows the scheme of insecure links', () => {
	expect(splitLink('http://www.example.com')).toEqual({
		prefix: 'http://www.',
		domain: 'example.com',
		suffix: '',
	});
});

it('keeps hosts without a base domain whole', () => {
	expect(splitLink('https://localhost:3000/a')).toEqual({
		prefix: '',
		domain: 'localhost',
		suffix: ':3000/a',
	});
	expect(splitLink('https://127.0.0.1')).toEqual({ prefix: '', domain: '127.0.0.1', suffix: '' });
	expect(splitLink('https://[::1]:80')).toEqual({ prefix: '', domain: '[::1]', suffix: ':80' });
});

it('is not fooled by links that pose as another site', () => {
	expect(splitLink('https://google.com@evil.com')?.domain).toBe('evil.com');
	expect(splitLink('https://google.com.evil.com')?.domain).toBe('evil.com');
	expect(splitLink('https://evil.com\\@google.com')?.domain).toBe('evil.com');
});

it('rejects links without a web scheme or a host', () => {
	expect(splitLink('')).toBe(null);
	expect(splitLink('example.com')).toBe(null);
	expect(splitLink('https://user@')).toBe(null);
});
