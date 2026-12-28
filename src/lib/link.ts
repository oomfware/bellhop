/** Content types of the links that `isWebLink` accepts, preferred one first. */
export const LINK_TYPES = ['x-scheme-handler/https', 'x-scheme-handler/http'];

/**
 * Check whether text is a complete link that a browser can open.
 *
 * @param text text to check
 * @returns whether the text is an HTTP or HTTPS link
 */
export const isWebLink = (text: string): boolean => /^https?:\/\/[^\s/]/i.test(text);
