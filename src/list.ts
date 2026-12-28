import { listBrowsers } from './browsers/detect.ts';

/** Print every detected browser and profile, for finding out why one is missing. */
export const printBrowsers = (): void => {
	for (const browser of listBrowsers()) {
		print(`${browser.name} (${browser.id})`);
		for (const profile of browser.profiles) {
			print(`  ${profile.name}: ${profile.args.join(' ')}`);
		}
	}
};
