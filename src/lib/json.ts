/**
 * Check whether parsed JSON is an object.
 *
 * @param value parsed JSON
 * @returns whether the value is an object rather than an array, a primitive, or null
 */
export const isRecord = (value: unknown): value is Record<string, unknown> => {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/**
 * Get parsed JSON as text that is worth showing.
 *
 * @param value parsed JSON
 * @returns the text, or null if the value is empty or not a string
 */
export const asText = (value: unknown): string | null => {
	return typeof value === 'string' && value !== '' ? value : null;
};
