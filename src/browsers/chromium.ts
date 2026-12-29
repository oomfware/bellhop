import { mapDefined } from '@mary-ext/array-fns';

import { isDirectory, pathExists, readTextFileIfExists } from '../lib/fs.ts';
import { asText, isRecord } from '../lib/json.ts';

import type { BrowserProfile, ProfileAvatar } from './browser.ts';
import { REGISTRY_FILES } from './data-dir.ts';

// colors are stored as signed 32-bit ARGB
const asColor = (value: unknown): string | null => {
	return typeof value === 'number' ? `#${(value & 0xffffff).toString(16).padStart(6, '0')}` : null;
};

const readProfileRegistry = (root: string): Record<string, unknown> => {
	const state: unknown = JSON.parse(readTextFileIfExists(`${root}/${REGISTRY_FILES.chromium}`) ?? '{}');
	const registry = isRecord(state) && isRecord(state.profile) ? state.profile.info_cache : undefined;

	return isRecord(registry) ? registry : {};
};

// matches the check in Chromium, which ignores anything else
const isDirectoryName = (name: string): boolean => {
	return name !== '' && name !== '.' && name !== '..' && !name.includes('/');
};

const getProfileName = (info: Record<string, unknown>): string | null => {
	const name = asText(info.enterprise_label) ?? asText(info.name);
	const accountName = asText(info.gaia_given_name) ?? asText(info.gaia_name);

	// generated names such as 'Person 1' say little on their own
	if (info.is_using_default_name === true && accountName !== null) {
		return name === null ? accountName : `${accountName} (${name})`;
	}

	return name;
};

const findPicture = (path: string, info: Record<string, unknown>): string | null => {
	const candidates: string[] = [];
	// specific to Helium
	if (info.is_using_custom_avatar === true) {
		candidates.push(asText(info.custom_avatar_picture_file_name) ?? 'Custom Avatar Picture.png');
	}
	if (info.use_gaia_picture === true || info.is_using_default_avatar === true) {
		candidates.push(asText(info.gaia_picture_file_name) ?? 'Google Profile Picture.png');
	}

	const paths = mapDefined(candidates, (name) => (isDirectoryName(name) ? `${path}/${name}` : undefined));

	return paths.find(pathExists) ?? null;
};

const getAvatar = (path: string, info: Record<string, unknown>): ProfileAvatar => {
	const picture = findPicture(path, info);
	if (picture !== null) {
		return { type: 'picture', path: picture };
	}

	// the other colors are close to black in dark themes
	const background = asColor(info.profile_color_seed) ?? asColor(info.profile_highlight_color);

	return background === null ? { type: 'plain' } : { type: 'color', background, foreground: null };
};

/**
 * List the profiles of a browser based on Chromium.
 *
 * @param root absolute path of the directory containing `Local State`
 * @returns existing profiles, sorted by name
 * @throws {GLib.Error} if the profile registry exists but cannot be read
 * @throws {SyntaxError} if the profile registry is malformed
 */
export const listChromiumProfiles = (root: string): BrowserProfile[] => {
	const profiles = mapDefined(Object.entries(readProfileRegistry(root)), ([directory, info]) => {
		const path = `${root}/${directory}`;

		// the browser would create a new profile for a missing directory
		if (!isRecord(info) || info.is_ephemeral === true || !isDirectoryName(directory) || !isDirectory(path)) {
			return undefined;
		}

		return {
			id: directory,
			name: getProfileName(info) ?? directory,
			avatar: getAvatar(path, info),
			args: [`--profile-directory=${directory}`],
		};
	});

	return profiles.toSorted((a, b) => a.name.localeCompare(b.name));
};
