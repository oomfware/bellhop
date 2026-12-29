import GLib from 'gi://GLib';

import { mapDefined } from '@mary-ext/array-fns';

import { getErrorMessage } from '../lib/errors.ts';
import { isDirectory, pathExists, readTextFileIfExists } from '../lib/fs.ts';
import { parseIni } from '../lib/ini.ts';
import { asText } from '../lib/json.ts';
import { querySqlite } from '../lib/sqlite.ts';

import type { BrowserProfile, ProfileAvatar } from './browser.ts';
import { REGISTRY_FILES, type DataDir } from './data-dir.ts';

/** Which copy of a browser to list the profiles of. */
export interface FirefoxInstall {
	/** where the profiles are */
	data: DataDir;
	/** directories of other installed browsers sharing the same data, whose profiles are left out */
	otherInstallDirs: readonly string[];
}

interface ProfileEntry {
	name: string;
	/** relative to the data directory, or absolute */
	path: string;
	groupId: string | null;
}

const readProfileEntries = (root: string): ProfileEntry[] => {
	const ini = parseIni(readTextFileIfExists(`${root}/${REGISTRY_FILES.firefox}`) ?? '');

	const numbered = mapDefined([...ini], ([section, keys]) => {
		const index = /^Profile(\d+)$/.exec(section)?.[1];
		const path = keys.get('Path');
		if (index === undefined || path === undefined) {
			return undefined;
		}

		const entry: ProfileEntry = {
			name: keys.get('Name') ?? path,
			path,
			groupId: keys.get('StoreID') ?? null,
		};

		return { index: Number(index), entry };
	});

	return numbered.toSorted((a, b) => a.index - b.index).map(({ entry }) => entry);
};

const createProfile = (
	{ root, browserRoot }: DataDir,
	path: string,
	details: Pick<BrowserProfile, 'name' | 'avatar'>,
): BrowserProfile | undefined => {
	// profiles stay registered after their browser is uninstalled or their directory is deleted
	if (!isDirectory(GLib.canonicalize_filename(path, root))) {
		return undefined;
	}

	// `-P` only accepts names from `profiles.ini`, which does not list the profiles within a group
	return { id: path, ...details, args: ['--profile', GLib.canonicalize_filename(path, browserRoot)] };
};

const findPicture = (root: string, avatar: string | null): string | null => {
	// anything that is not the name of a built-in picture names a file
	if (avatar === null || avatar.includes('/')) {
		return null;
	}

	const path = `${root}/Profile Groups/avatars/${avatar}`;

	return pathExists(path) ? path : null;
};

const getAvatar = (root: string, row: Record<string, unknown>): ProfileAvatar => {
	const picture = findPicture(root, asText(row.avatar));
	if (picture !== null) {
		return { type: 'picture', path: picture };
	}

	// swapped, since the backgrounds of most themes are too dark to tell apart
	const background = asText(row.themeFg);
	const foreground = asText(row.themeBg);
	return background === null ? { type: 'plain' } : { type: 'color', background, foreground };
};

const readGroup = (data: DataDir, groupId: string): BrowserProfile[] => {
	const database = `${data.root}/Profile Groups/${groupId}.sqlite`;
	if (!/^\w+$/.test(groupId) || !pathExists(database)) {
		return [];
	}

	try {
		const rows = querySqlite(
			database,
			'SELECT path, name, avatar, themeFg, themeBg FROM Profiles ORDER BY id',
		);

		return mapDefined(rows, (row) => {
			const path = asText(row.path);
			if (path === null) {
				return undefined;
			}

			return createProfile(data, path, {
				name: asText(row.name) ?? path,
				avatar: getAvatar(data.root, row),
			});
		});
	} catch (error) {
		console.warn(`could not read a Firefox profile group: ${getErrorMessage(error)}`);
		return [];
	}
};

const readInstallDir = (root: string, path: string): string | null => {
	const directory = GLib.canonicalize_filename(path, root);
	const ini = parseIni(readTextFileIfExists(`${directory}/compatibility.ini`) ?? '');

	return ini.get('Compatibility')?.get('LastPlatformDir') ?? null;
};

/**
 * List the profiles of a browser based on Firefox, including those in profile groups.
 *
 * @param install browser to list the profiles of
 * @returns existing profiles, sorted by name
 * @throws {GLib.Error} if a profile registry exists but cannot be read
 */
export const listFirefoxProfiles = ({ data, otherInstallDirs }: FirefoxInstall): BrowserProfile[] => {
	const entries = readProfileEntries(data.root).filter((entry) => {
		// release channels share their data, but should not open each other's profiles
		const installDir = readInstallDir(data.root, entry.path);

		return installDir === null || !otherInstallDirs.includes(installDir);
	});

	const profiles = entries.flatMap((entry): BrowserProfile[] => {
		const group = entry.groupId === null ? [] : readGroup(data, entry.groupId);
		if (group.length > 0) {
			return group;
		}

		const profile = createProfile(data, entry.path, { name: entry.name, avatar: { type: 'plain' } });
		if (profile !== undefined) {
			return [profile];
		}

		return [];
	});

	// oxlint-disable-next-line unicorn/no-array-sort -- local array
	return profiles.sort((a, b) => a.name.localeCompare(b.name));
};
