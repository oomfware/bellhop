/** How the user wants a set of items to be offered. */
export interface Arrangement {
	/** IDs in the chosen order. items that are missing here come last */
	order: readonly string[];
	/** IDs of items to leave out */
	hidden: readonly string[];
}

/** Arrangement that keeps everything as it is. */
export const DEFAULT_ARRANGEMENT: Arrangement = { order: [], hidden: [] };

/**
 * Sort items into the order chosen by the user.
 *
 * @param items items in their usual order
 * @param arrangement how to arrange them
 * @returns every item, including hidden ones
 */
export const sortItems = <T extends { id: string }>(items: readonly T[], { order }: Arrangement): T[] => {
	const positions = new Map(order.map((id, index) => [id, index]));
	const getPosition = ({ id }: T): number => positions.get(id) ?? order.length;

	return items.toSorted((a, b) => getPosition(a) - getPosition(b));
};

/**
 * Change the order of the items that exist right now. Others keep their place, in case they return.
 *
 * @param arrangement arrangement to base the new one on
 * @param ids IDs of every existing item, in their new order
 * @returns changed arrangement
 */
export const withOrder = (arrangement: Arrangement, ids: readonly string[]): Arrangement => {
	const existing = new Set(ids);
	const remaining = [...ids];
	const order = arrangement.order.map((id) => (existing.has(id) ? (remaining.shift() ?? id) : id));

	return { ...arrangement, order: [...order, ...remaining] };
};

/**
 * Hide an item.
 *
 * @param arrangement arrangement to base the new one on
 * @param id ID of the item
 * @returns changed arrangement
 */
export const withHidden = (arrangement: Arrangement, id: string): Arrangement => {
	return { ...arrangement, hidden: [...new Set([...arrangement.hidden, id])] };
};

/**
 * Stop hiding an item.
 *
 * @param arrangement arrangement to base the new one on
 * @param id ID of the item
 * @returns changed arrangement
 */
export const withoutHidden = (arrangement: Arrangement, id: string): Arrangement => {
	return { ...arrangement, hidden: arrangement.hidden.filter((other) => other !== id) };
};
