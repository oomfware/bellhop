import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import { describe, expect, it, vi } from 'vitest';

import { ConfigStore, parseConfig, serializeConfig, type Config } from './config.ts';
import { readTextFileIfExists } from './lib/fs.ts';
import { useTempDir, writeFile } from './test-utils.ts';

const CONFIG: Config = {
	browsers: { order: ['b.desktop', 'a.desktop'], hidden: ['a.desktop'] },
	profiles: new Map([['b.desktop', { order: [], hidden: ['Profile 1'] }]]),
};
const DEFAULT_CONFIG = parseConfig('{}');

describe('parseConfig', () => {
	it('restores a stored configuration', () => {
		expect(parseConfig(serializeConfig(CONFIG))).toEqual(CONFIG);
	});

	it('ignores anything invalid', () => {
		const text = '{ "browsers": { "order": ["a", "b", "a"], "hidden": [1] }, "profiles": { "a": null } }';
		expect(parseConfig(text)).toEqual({
			browsers: { order: ['a', 'b'], hidden: [] },
			profiles: new Map([['a', { order: [], hidden: [] }]]),
		});
		expect(parseConfig('{ "browsers": [], "profiles": "a" }')).toEqual(DEFAULT_CONFIG);
	});
});

describe('ConfigStore', () => {
	it('saves changes and reports them', () => {
		const path = `${useTempDir()}/bellhop/config.json`;
		const store = new ConfigStore(path);
		expect(store.current).toEqual(DEFAULT_CONFIG);

		const listener = vi.fn();
		const unsubscribe = store.subscribe(listener);
		store.update(CONFIG);
		expect(listener).toHaveBeenCalledTimes(1);
		expect(new ConfigStore(path).current).toEqual(CONFIG);

		unsubscribe();
		store.update(DEFAULT_CONFIG);
		expect(listener).toHaveBeenCalledTimes(1);
	});

	it('falls back to the defaults if the file is malformed', () => {
		const path = `${useTempDir()}/config.json`;
		for (const text of ['{', 'null']) {
			writeFile(path, text);
			expect(new ConfigStore(path).current).toEqual(DEFAULT_CONFIG);
		}
	});

	it('writes through symbolic links', () => {
		const directory = useTempDir();
		const path = `${directory}/config.json`;
		Gio.File.new_for_path(path).make_symbolic_link('dotfiles/bellhop.json', null);

		// the target does not exist the first time
		for (const config of [CONFIG, DEFAULT_CONFIG]) {
			new ConfigStore(path).update(config);
			expect(GLib.file_test(path, GLib.FileTest.IS_SYMLINK)).toBe(true);
			expect(readTextFileIfExists(`${directory}/dotfiles/bellhop.json`)).toBe(serializeConfig(config));
		}
	});
});
