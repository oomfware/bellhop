import GLib from 'gi://GLib';

import { pathExists } from '../lib/fs.ts';

import type { Installation, Product } from './products.ts';

/** A directory that a browser keeps its profiles in. */
export interface DataDir {
	/** absolute path */
	root: string;
	/** absolute path as seen by the browser, which differs in some sandboxes */
	browserRoot: string;
}

/** Base directories of the user. */
export interface UserDirs {
	/** absolute path of the home directory */
	home: string;
	/** absolute path of the configuration directory */
	config: string;
}

/**
 * Get the base directories of the current user.
 *
 * @returns directories from the environment
 */
export const getUserDirs = (): UserDirs => ({
	home: GLib.get_home_dir(),
	config: GLib.get_user_config_dir(),
});

/** Names of the files that browsers register their profiles in, by family. */
export const REGISTRY_FILES = { chromium: 'Local State', firefox: 'profiles.ini' };

const same = (root: string): DataDir => ({ root, browserRoot: root });

const listCandidates = (
	product: Product,
	installation: Installation,
	{ home, config }: UserDirs,
): DataDir[] => {
	const { homePaths, configPaths } = product;

	switch (installation.type) {
		case 'native': {
			return [
				...homePaths.map((path) => same(`${home}/${path}`)),
				...configPaths.map((path) => same(`${config}/${path}`)),
			];
		}
		case 'flatpak': {
			const base = `${home}/.var/app/${installation.appId}`;
			return [
				// these are mounted over the home directory. a running Firefox only recognizes its profile by the path
				// it was started with
				...homePaths.map((path): DataDir => ({ root: `${base}/${path}`, browserRoot: `${home}/${path}` })),
				...configPaths.map((path) => same(`${base}/config/${path}`)),
			];
		}
		case 'snap': {
			const paths = [
				...homePaths.map((path) => `common/${path}`),
				...configPaths.flatMap((path) => [`common/${path}`, `current/.config/${path}`]),
			];
			return [`${home}/snap`, `${home}/.snap/data`].flatMap((snaps) =>
				paths.map((path) => same(`${snaps}/${installation.name}/${path}`)),
			);
		}
	}
};

/**
 * Find where a browser keeps its profiles.
 *
 * @param product browser to look for
 * @param installation how the browser is installed
 * @param userDirs base directories of the user
 * @returns directory with a profile registry, or null if the browser has not created one yet
 */
export const findDataDir = (
	product: Product,
	installation: Installation,
	userDirs: UserDirs,
): DataDir | null => {
	// leftover directories without a registry are common, even for browsers that were never installed
	const registry = REGISTRY_FILES[product.family];
	return (
		listCandidates(product, installation, userDirs).find(({ root }) => pathExists(`${root}/${registry}`)) ??
		null
	);
};
