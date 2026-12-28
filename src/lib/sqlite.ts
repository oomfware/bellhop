import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import { getFileSize, pathExists } from './fs.ts';
import { isRecord } from './json.ts';

const BUSY_TIMEOUT_MS = 250;

/**
 * Run the `sqlite3` program.
 *
 * @param args arguments for the program
 * @returns standard output
 * @throws {GLib.Error} if the program is not installed
 * @throws {Error} if the program fails
 */
export const runSqlite = (args: readonly string[]): string => {
	const subprocess = Gio.Subprocess.new(
		['sqlite3', ...args],
		// oxlint-disable-next-line typescript/no-unsafe-enum-assignment -- combined flags
		Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE,
	);

	const [, stdout, stderr] = subprocess.communicate_utf8(null, null);
	if (!subprocess.get_successful()) {
		throw new Error(`'sqlite3' failed: ${stderr.trim()}`);
	}

	return stdout;
};

/**
 * Run a query on an SQLite database that another program may be using.
 *
 * @param path absolute path of the database
 * @param query SQL statement that only reads
 * @returns rows with their columns by name
 * @throws {GLib.Error} if the `sqlite3` program is not installed
 * @throws {Error} if the database cannot be read
 */
export const querySqlite = (path: string, query: string): Record<string, unknown>[] => {
	// recent changes are only in the write-ahead log while the database is in use. in any other case, SQLite
	// would create the files missing next to the database unless it is opened as immutable
	const isInUse = getFileSize(`${path}-wal`) > 0 && pathExists(`${path}-shm`);

	const output = runSqlite([
		// skips the user's own configuration, which can change the output
		'-init',
		'/dev/null',
		'-batch',
		'-readonly',
		'-json',
		'-cmd',
		`.timeout ${BUSY_TIMEOUT_MS}`,
		`${GLib.filename_to_uri(path, null)}?${isInUse ? 'mode=ro' : 'immutable=1'}`,
		query,
	]);

	const rows: unknown = output.trim() === '' ? [] : JSON.parse(output);

	return Array.isArray(rows) ? rows.filter(isRecord) : [];
};
