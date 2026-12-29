import { expect, it } from 'vitest';

import { runSqlite } from '../lib/sqlite.ts';
import { useTempDir, writeFile } from '../test-utils.ts';

import { listFirefoxProfiles } from './firefox.ts';

const createProfileDir = (root: string, path: string, installDir: string): void => {
	writeFile(`${root}/${path}/compatibility.ini`, `[Compatibility]\nLastPlatformDir=${installDir}\n`);
};

const createGroup = (root: string, id: string, rows: string[]): void => {
	writeFile(`${root}/Profile Groups/avatars/custom-id`, '');
	runSqlite([
		`${root}/Profile Groups/${id}.sqlite`,
		[
			'CREATE TABLE Profiles (id INTEGER PRIMARY KEY, path TEXT, name TEXT, avatar TEXT, themeId TEXT, themeFg TEXT, themeBg TEXT);',
			...rows.map((row) => `INSERT INTO Profiles VALUES (${row});`),
		].join('\n'),
	]);
};

it('lists profiles in groups instead of the entry representing the group', () => {
	const root = useTempDir();
	for (const path of ['a.default', 'b.Profile 1']) {
		createProfileDir(root, path, '/usr/lib/firefox');
	}
	createGroup(root, '1a2b3c4d', [
		"1, 'a.default', 'Work (It''s)', 'star', 't', 'rgb(1,2,3)', 'rgb(4,5,6)'",
		"2, 'b.Profile 1', 'Personal', 'custom-id', 't', 'rgb(1,2,3)', 'rgb(4,5,6)'",
		"3, 'c.deleted', 'Deleted', 'star', 't', '', ''",
	]);
	writeFile(
		`${root}/profiles.ini`,
		'[General]\nVersion=2\n\n[Profile0]\nName=default\nIsRelative=1\nPath=a.default\nStoreID=1a2b3c4d\n',
	);

	const data = { root, browserRoot: '/sandbox' };
	expect(listFirefoxProfiles({ data, otherInstallDirs: [] })).toEqual([
		{
			id: 'b.Profile 1',
			name: 'Personal',
			avatar: { type: 'picture', path: `${root}/Profile Groups/avatars/custom-id` },
			args: ['--profile', '/sandbox/b.Profile 1'],
		},
		{
			id: 'a.default',
			name: "Work (It's)",
			avatar: { type: 'color', background: 'rgb(1,2,3)', foreground: 'rgb(4,5,6)' },
			args: ['--profile', '/sandbox/a.default'],
		},
	]);
});

it('falls back to the entry when its group is unusable', () => {
	const root = useTempDir();
	createProfileDir(root, 'a.default', '/usr/lib/firefox');
	writeFile(`${root}/Profile Groups/broken.sqlite`, 'not a database');
	writeFile(
		`${root}/profiles.ini`,
		'[Profile0]\nName=default\nIsRelative=1\nPath=a.default\nStoreID=broken\n',
	);

	const profiles = listFirefoxProfiles({ data: { root, browserRoot: root }, otherInstallDirs: [] });
	expect(profiles.map(({ name }) => name)).toEqual(['default']);
});

it('leaves out missing profiles and those of other installed browsers', () => {
	const root = useTempDir();
	const external = useTempDir();
	createProfileDir(root, 'stable', '/usr/lib/firefox');
	createProfileDir(root, 'nightly', '/opt/nightly');
	createProfileDir(root, 'uninstalled', '/opt/uninstalled');
	writeFile(
		`${root}/profiles.ini`,
		[
			'[Profile3]\nName=external\nIsRelative=0\nPath=' + external,
			'[Profile0]\nName=stable\nIsRelative=1\nPath=stable',
			'[Profile1]\nName=nightly\nIsRelative=1\nPath=nightly',
			'[Profile2]\nName=missing\nIsRelative=1\nPath=missing',
			'[Profile4]\nName=uninstalled\nIsRelative=1\nPath=uninstalled',
		].join('\n\n'),
	);

	const profiles = listFirefoxProfiles({
		data: { root, browserRoot: root },
		otherInstallDirs: ['/opt/nightly'],
	});
	expect(profiles.map(({ name, args }) => [name, args[1]])).toEqual([
		['external', external],
		['stable', `${root}/stable`],
		['uninstalled', `${root}/uninstalled`],
	]);
});
