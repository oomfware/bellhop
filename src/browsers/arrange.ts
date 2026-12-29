import { mapDefined } from '@mary-ext/array-fns';

import type { Config } from '../config.ts';
import { DEFAULT_ARRANGEMENT, sortItems, type Arrangement } from '../lib/arrangement.ts';

import type { Browser } from './browser.ts';

/**
 * Check whether the user can arrange the profiles of a browser. A lone profile is only hidden along with its
 * browser.
 *
 * @param browser browser to check, with all of its profiles
 * @returns whether there is more than one profile
 */
export const hasSeveralProfiles = (browser: Browser): boolean => browser.profiles.length > 1;

/**
 * Get how the profiles of a browser are arranged.
 *
 * @param config configuration of the user
 * @param browser browser to look up, with all of its profiles
 * @returns arrangement of its profiles
 */
export const getProfileArrangement = (config: Config, browser: Browser): Arrangement => {
	const arrangement = hasSeveralProfiles(browser) ? config.profiles.get(browser.id) : undefined;

	return arrangement ?? DEFAULT_ARRANGEMENT;
};

const sortProfiles = (browser: Browser, config: Config): Browser => {
	return { ...browser, profiles: sortItems(browser.profiles, getProfileArrangement(config, browser)) };
};

/**
 * Sort browsers and their profiles into the order chosen by the user.
 *
 * @param browsers detected browsers
 * @param config configuration of the user
 * @returns every browser and profile, including hidden ones
 */
export const sortBrowsers = (browsers: readonly Browser[], config: Config): Browser[] => {
	return sortItems(browsers, config.browsers).map((browser) => sortProfiles(browser, config));
};

/**
 * Arrange browsers and their profiles like the user wants them, without hidden ones.
 *
 * @param browsers detected browsers
 * @param config configuration of the user
 * @returns browsers to offer
 */
export const arrangeBrowsers = (browsers: readonly Browser[], config: Config): Browser[] => {
	return mapDefined(sortBrowsers(browsers, config), (browser) => {
		if (config.browsers.hidden.includes(browser.id)) {
			return undefined;
		}

		const { hidden } = getProfileArrangement(config, browser);
		if (hidden.length === 0) {
			return browser;
		}

		const profiles = browser.profiles.filter(({ id }) => !hidden.includes(id));

		// without any profiles left, the browser would get to choose one by itself
		return profiles.length === 0 ? undefined : { ...browser, profiles };
	});
};
