import { expect, it } from 'vitest';

import { useTempDir, writeFile } from '../test-utils.ts';

import { findDataDir, type DataDir } from './data-dir.ts';
import { findProduct, type Installation } from './products.ts';

const find = (home: string, installation: Installation): DataDir | null => {
	const product = findProduct(installation);
	if (product === null) {
		throw new Error('unknown browser');
	}
	return findDataDir(product, installation, { home, config: `${home}/.config` });
};

it('prefers the legacy directory of Firefox', () => {
	const home = useTempDir();
	const installation: Installation = { type: 'native', program: 'firefox' };
	expect(find(home, installation)).toBe(null);
	writeFile(`${home}/.config/mozilla/firefox/profiles.ini`, '');
	expect(find(home, installation)?.root).toBe(`${home}/.config/mozilla/firefox`);
	writeFile(`${home}/.mozilla/firefox/profiles.ini`, '');
	expect(find(home, installation)?.root).toBe(`${home}/.mozilla/firefox`);
});

it('ignores directories without a profile registry', () => {
	const home = useTempDir();
	writeFile(`${home}/.config/vivaldi/other`, '');
	expect(find(home, { type: 'native', program: 'vivaldi-stable' })).toBe(null);
});

it('translates paths that Flatpak mounts over the home directory', () => {
	const home = useTempDir();
	const base = `${home}/.var/app`;
	writeFile(`${base}/app.zen_browser.zen/.zen/profiles.ini`, '');
	expect(find(home, { type: 'flatpak', appId: 'app.zen_browser.zen' })).toEqual({
		root: `${base}/app.zen_browser.zen/.zen`,
		browserRoot: `${home}/.zen`,
	});
	writeFile(`${base}/com.brave.Browser/config/BraveSoftware/Brave-Browser/Local State`, '{}');
	const brave = `${base}/com.brave.Browser/config/BraveSoftware/Brave-Browser`;
	expect(find(home, { type: 'flatpak', appId: 'com.brave.Browser' })).toEqual({
		root: brave,
		browserRoot: brave,
	});
});

it('finds the data of snaps', () => {
	const home = useTempDir();
	writeFile(`${home}/snap/firefox/common/.mozilla/firefox/profiles.ini`, '');
	writeFile(`${home}/snap/chromium/common/chromium/Local State`, '{}');
	writeFile(`${home}/snap/opera/current/.config/opera/Local State`, '{}');
	expect(find(home, { type: 'snap', name: 'firefox' })?.root).toBe(
		`${home}/snap/firefox/common/.mozilla/firefox`,
	);
	expect(find(home, { type: 'snap', name: 'chromium' })?.root).toBe(`${home}/snap/chromium/common/chromium`);
	expect(find(home, { type: 'snap', name: 'opera' })?.root).toBe(`${home}/snap/opera/current/.config/opera`);
});
