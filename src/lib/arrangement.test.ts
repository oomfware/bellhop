import { describe, expect, it } from 'vitest';

import { DEFAULT_ARRANGEMENT, sortItems, withHidden, withOrder, withoutHidden } from './arrangement.ts';

const createItems = (ids: string): { id: string }[] => Array.from(ids, (id) => ({ id }));
const getIds = (items: readonly { id: string }[]): string => items.map(({ id }) => id).join('');

describe('sortItems', () => {
	it('keeps the usual order by default', () => {
		expect(getIds(sortItems(createItems('bca'), DEFAULT_ARRANGEMENT))).toBe('bca');
	});

	it('puts new items last, in their usual order', () => {
		expect(getIds(sortItems(createItems('zabyc'), { order: ['c', 'a', 'b'], hidden: [] }))).toBe('cabzy');
	});
});

describe('withOrder', () => {
	it('stores every item', () => {
		expect(withOrder(DEFAULT_ARRANGEMENT, ['b', 'a']).order).toEqual(['b', 'a']);
	});

	it('keeps the place of missing items', () => {
		const arrangement = { order: ['a', 'missing', 'b', 'c'], hidden: ['a'] };
		expect(withOrder(arrangement, ['c', 'a', 'b', 'new'])).toEqual({
			order: ['c', 'missing', 'a', 'b', 'new'],
			hidden: ['a'],
		});
	});
});

describe('withHidden', () => {
	it('hides an item once', () => {
		const arrangement = { order: ['a'], hidden: ['missing'] };
		const hidden = withHidden(withHidden(arrangement, 'a'), 'a');
		expect(hidden).toEqual({ order: ['a'], hidden: ['missing', 'a'] });
		expect(withoutHidden(hidden, 'a')).toEqual(arrangement);
	});
});
