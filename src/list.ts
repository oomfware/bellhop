import { getProfileArrangement, sortBrowsers } from './browsers/arrange.ts';
import { listBrowsers } from './browsers/detect.ts';
import { ConfigStore, getConfigPath } from './config.ts';

const getSuffix = (isHidden: boolean): string => (isHidden ? ' [hidden]' : '');

/** Print every detected browser and profile, for finding out why one is missing. */
export const printBrowsers = (): void => {
	const config = new ConfigStore(getConfigPath()).current;
	for (const browser of sortBrowsers(listBrowsers(), config)) {
		print(`${browser.name} (${browser.id})${getSuffix(config.browsers.hidden.includes(browser.id))}`);
		const { hidden } = getProfileArrangement(config, browser);
		for (const profile of browser.profiles) {
			print(`  ${profile.name}: ${profile.args.join(' ')}${getSuffix(hidden.includes(profile.id))}`);
		}
	}
};
