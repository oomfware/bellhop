import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import { afterEach } from 'vitest';

import { readTextFileIfExists } from './lib/fs.ts';

const tempDirs: string[] = [];

const removeRecursively = (file: Gio.File): void => {
	const type = file.query_file_type(Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
	if (type === Gio.FileType.DIRECTORY) {
		for (const info of file.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null)) {
			removeRecursively(file.get_child(info.get_name()));
		}
	}
	file.delete(null);
};

afterEach(() => {
	for (const path of tempDirs.splice(0)) {
		removeRecursively(Gio.File.new_for_path(path));
	}
});

/**
 * Create a temporary directory that is removed after the current test.
 *
 * @returns absolute path of the temporary directory
 */
export const useTempDir = (): string => {
	const path = GLib.dir_make_tmp('bellhop-XXXXXX');
	if (path === null) {
		throw new Error('failed to create a temporary directory');
	}
	tempDirs.push(path);
	return path;
};

/**
 * Write a text file, creating parent directories if needed.
 *
 * @param path absolute path to write
 * @param contents text to write
 */
export const writeFile = (path: string, contents: string): void => {
	GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o755);
	GLib.file_set_contents(path, contents);
};

/**
 * Wait for another program to create a file.
 *
 * @param path absolute path of the file
 * @returns a promise resolving to the contents of the file
 * @throws {Error} if the file does not appear in time
 */
export const waitForFile = async (path: string): Promise<string> => {
	for (let attempt = 0; attempt < 100; attempt++) {
		const contents = readTextFileIfExists(path);
		if (contents !== null) {
			return contents;
		}
		// oxlint-disable-next-line no-await-in-loop -- polling
		await new Promise((resolve) => setTimeout(resolve, 20));
	}
	throw new Error(`'${path}' was not created`);
};
