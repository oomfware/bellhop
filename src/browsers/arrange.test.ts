import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';

import { expect, it } from 'vitest';

import type { Config } from '../config.ts';

import { arrangeBrowsers, sortBrowsers } from './arrange.ts';
import type { Browser } from './browser.ts';

const createBrowser = (id: string, profileIds: readonly string[]): Browser => {
	const entry = '[Desktop Entry]\nType=Application\nName=Browser\nExec=true\n';
	const keyFile = new GLib.KeyFile();
	keyFile.load_from_data(entry, entry.length, GLib.KeyFileFlags.NONE);
	const appInfo = GioUnix.DesktopAppInfo.new_from_keyfile(keyFile);
	if (appInfo === null) {
		throw new Error('invalid desktop file');
	}
	const profiles = profileIds.map((profileId): Browser['profiles'][number] => {
		return { id: profileId, name: profileId, avatar: { type: 'plain' }, args: [] };
	});
	return { id, name: id, icon: null, appInfo, profiles };
};

const summarize = (browsers: readonly Browser[]): string[] => {
	return browsers.map(({ id, profiles }) => [id, ...profiles.map((profile) => profile.id)].join(' '));
};

const BROWSERS = [createBrowser('a', ['1', '2', '3']), createBrowser('b', []), createBrowser('c', ['1'])];

it('sorts browsers and profiles, including hidden ones', () => {
	const config: Config = {
		browsers: { order: ['c', 'a'], hidden: ['a'] },
		profiles: new Map([['a', { order: ['3'], hidden: ['1'] }]]),
	};
	expect(summarize(sortBrowsers(BROWSERS, config))).toEqual(['c 1', 'a 3 1 2', 'b']);
});

it('leaves out hidden browsers and profiles', () => {
	const config: Config = {
		browsers: { order: [], hidden: ['b'] },
		profiles: new Map([['a', { order: ['3'], hidden: ['1'] }]]),
	};
	expect(summarize(arrangeBrowsers(BROWSERS, config))).toEqual(['a 3 2', 'c 1']);
});

it('leaves out browsers whose profiles are all hidden', () => {
	const config: Config = {
		browsers: { order: [], hidden: [] },
		profiles: new Map([['a', { order: [], hidden: ['1', '2', '3'] }]]),
	};
	expect(summarize(arrangeBrowsers(BROWSERS, config))).toEqual(['b', 'c 1']);
});

it('offers a lone profile even if it was hidden while there were others', () => {
	const config: Config = {
		browsers: { order: [], hidden: [] },
		profiles: new Map([['c', { order: [], hidden: ['1'] }]]),
	};
	expect(summarize(arrangeBrowsers(BROWSERS, config))).toEqual(['a 1 2 3', 'b', 'c 1']);
});
