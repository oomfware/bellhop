import GLib from 'gi://GLib';

import { expect, it } from 'vitest';

import { useTempDir, writeFile } from '../test-utils.ts';

import { listChromiumProfiles } from './chromium.ts';

const createRoot = (profiles: Record<string, unknown>, directories: readonly string[]): string => {
	const root = useTempDir();
	writeFile(`${root}/Local State`, JSON.stringify({ profile: { info_cache: profiles } }));
	for (const directory of directories) {
		GLib.mkdir_with_parents(`${root}/${directory}`, 0o755);
	}
	return root;
};

it('lists registered profiles by name', () => {
	const root = createRoot(
		{
			Default: { name: 'Work', profile_color_seed: -16711936 },
			'Profile 1': { name: 'Personal', use_gaia_picture: true, gaia_picture_file_name: 'Picture.png' },
		},
		['Default', 'Profile 1', 'Guest Profile'],
	);
	writeFile(`${root}/Profile 1/Picture.png`, '');

	expect(listChromiumProfiles(root)).toEqual([
		{
			id: 'Profile 1',
			name: 'Personal',
			avatar: { type: 'picture', path: `${root}/Profile 1/Picture.png` },
			args: ['--profile-directory=Profile 1'],
		},
		{
			id: 'Default',
			name: 'Work',
			avatar: { type: 'color', background: '#00ff00', foreground: null },
			args: ['--profile-directory=Default'],
		},
	]);
});

it('adds the account to generated names', () => {
	const root = createRoot(
		{
			Default: { name: 'Person 1', is_using_default_name: true, gaia_given_name: 'Alex' },
			'Profile 1': { name: 'Personal', is_using_default_name: false, gaia_given_name: 'Alex' },
			'Profile 2': { name: 'Person 2', is_using_default_name: true },
		},
		['Default', 'Profile 1', 'Profile 2'],
	);
	expect(listChromiumProfiles(root).map(({ name }) => name)).toEqual([
		'Alex (Person 1)',
		'Person 2',
		'Personal',
	]);
});

it('leaves out profiles that cannot be opened', () => {
	const root = createRoot(
		{
			Default: { name: 'Default' },
			'Profile 1': { name: 'Missing' },
			'Profile 2': { name: 'Temporary', is_ephemeral: true },
			'..': { name: 'Parent' },
			'Profile 3': 'malformed',
		},
		['Default', 'Profile 2', 'Profile 3'],
	);
	expect(listChromiumProfiles(root).map(({ name }) => name)).toEqual(['Default']);
});

it('accepts a registry without profiles', () => {
	const root = useTempDir();
	writeFile(`${root}/Local State`, '{"os_crypt":{}}');
	expect(listChromiumProfiles(root)).toEqual([]);
});
