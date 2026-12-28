import GLib from 'gi://GLib';

import { mapDefined } from '@mary-ext/array-fns';

import { getFileSize, pathExists, readTextFileIfExists, resolvePath } from '../lib/fs.ts';

const MAX_SCRIPT_SIZE = 64 * 1024;

const PROFILE_OPTION = /^(?:-P|--?profile|--profile-directory|--user-data-dir|--app|--app-id)(?:=|$)/;

/** The command of a desktop entry. */
export interface ProgramCommand {
	/** program as written, either a name or an absolute path */
	program: string;
	/** whether the arguments already select a profile or a web app */
	isPinned: boolean;
}

/**
 * Split the `Exec` value of a desktop entry into the parts that identify a browser.
 *
 * @param exec value of the `Exec` key
 * @returns parsed command, or null if there is none
 */
export const parseProgramCommand = (exec: string): ProgramCommand | null => {
	let words: string[];
	try {
		words = GLib.shell_parse_argv(exec)[1] ?? [];
	} catch (error) {
		if (error instanceof GLib.Error) {
			return null;
		}

		throw error;
	}

	const start = words.findIndex((word) => !/^(?:.*\/)?env$|^\w+=/.test(word));
	const program = words[start];
	if (program === undefined) {
		return null;
	}

	return { program, isPinned: words.slice(start + 1).some((word) => PROFILE_OPTION.test(word)) };
};

const isInstallDir = (path: string): boolean => pathExists(`${path}/application.ini`);

/**
 * Find the directory that a browser based on Firefox is installed in.
 *
 * @param program name or absolute path of the program that starts it
 * @returns absolute path without symbolic links, or null if it cannot be determined
 */
export const findFirefoxInstallDir = (program: string): string | null => {
	const found = GLib.find_program_in_path(program);

	const path = found === null ? null : resolvePath(found);
	if (path === null) {
		return null;
	}

	const directory = GLib.path_get_dirname(path);
	if (isInstallDir(directory)) {
		return directory;
	}

	// distributions often start the browser through a short script
	const script = getFileSize(path) <= MAX_SCRIPT_SIZE ? readTextFileIfExists(path) : null;
	if (script === null || !script.startsWith('#!')) {
		return null;
	}

	const mentioned = mapDefined([...script.matchAll(/\/[^\s"'$`;|&()<>]+/g)], ([mention]) => {
		const target = resolvePath(mention);
		return target === null ? undefined : GLib.path_get_dirname(target);
	});

	return mentioned.find(isInstallDir) ?? null;
};
