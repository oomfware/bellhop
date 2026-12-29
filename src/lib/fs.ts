import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

/**
 * Check whether a path exists on the local filesystem.
 *
 * @param path absolute path to check
 * @returns whether the path exists, following symbolic links
 */
export const pathExists = (path: string): boolean => GLib.file_test(path, GLib.FileTest.EXISTS);

/**
 * Check whether a path is a directory.
 *
 * @param path absolute path to check
 * @returns whether the path is a directory, following symbolic links
 */
export const isDirectory = (path: string): boolean => GLib.file_test(path, GLib.FileTest.IS_DIR);

/**
 * Get the size of a file that may be missing.
 *
 * @param path absolute path to inspect
 * @returns size in bytes, or 0 if the file does not exist
 * @throws {GLib.Error} if the file exists but cannot be inspected
 */
export const getFileSize = (path: string): number => {
	const file = Gio.File.new_for_path(path);

	try {
		return file.query_info('standard::size', Gio.FileQueryInfoFlags.NONE, null).get_size();
	} catch (error) {
		if (error instanceof GLib.Error && error.matches(Gio.io_error_quark(), Gio.IOErrorEnum.NOT_FOUND)) {
			return 0;
		}

		throw error;
	}
};

/**
 * Read a UTF-8 text file that may be missing.
 *
 * @param path absolute path to read
 * @returns decoded file contents, or null if the file does not exist
 * @throws {GLib.Error} if the file exists but cannot be read
 */
export const readTextFileIfExists = (path: string): string | null => {
	try {
		return new TextDecoder().decode(GLib.file_get_contents(path)[1]);
	} catch (error) {
		if (error instanceof GLib.Error && error.matches(GLib.file_error_quark(), GLib.FileError.NOENT)) {
			return null;
		}

		throw error;
	}
};

/**
 * Replace the contents of a text file, creating it and its parent directories if needed.
 *
 * @param path absolute path to write; symbolic links are followed
 * @param contents text to write
 * @throws {GLib.Error} if the file cannot be written
 */
export const writeTextFile = (path: string, contents: string): void => {
	// this puts a new file in place of the old one, which would replace a link instead of following it
	const target = followSymlinks(path) ?? path;
	GLib.mkdir_with_parents(GLib.path_get_dirname(target), 0o700);
	GLib.file_set_contents(target, contents);
};

/**
 * Resolve every symbolic link in a path.
 *
 * @param path absolute path to resolve
 * @returns canonical path, or null if it does not exist
 */
export const resolvePath = (path: string): string | null => {
	const target = followSymlinks(path);

	return target !== null && pathExists(target) ? target : null;
};

/**
 * Replace every symbolic link in a path with its target.
 *
 * @param path absolute path to follow
 * @returns path without links, which may not exist, or null if the links lead nowhere
 */
const followSymlinks = (path: string): string | null => {
	let current = path;
	// matches the limit of the kernel
	for (let depth = 0; depth < 40; depth++) {
		const link = findSymlink(current);
		if (link === null) {
			return current;
		}
		current = link;
	}

	return null;
};

/**
 * Replace the first symbolic link in a path with its target.
 *
 * @param path absolute path to search
 * @returns path without that link, or null if there are no links in it
 */
const findSymlink = (path: string): string | null => {
	const parts = path.split('/').filter((part) => part !== '');
	let parent = '/';
	for (const [index, part] of parts.entries()) {
		const candidate = GLib.build_filenamev([parent, part]);
		if (GLib.file_test(candidate, GLib.FileTest.IS_SYMLINK)) {
			const target = GLib.canonicalize_filename(GLib.file_read_link(candidate), parent);
			return GLib.build_filenamev([target, ...parts.slice(index + 1)]);
		}
		parent = candidate;
	}
	return null;
};
