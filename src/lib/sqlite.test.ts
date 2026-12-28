import { expect, it } from 'vitest';

import { useTempDir } from '../test-utils.ts';

import { pathExists } from './fs.ts';
import { querySqlite, runSqlite } from './sqlite.ts';

it('leaves a database alone when only its log was left behind', () => {
	const root = useTempDir();
	const copy = `${root}/copy.sqlite`;
	runSqlite([
		`${root}/original.sqlite`,
		'CREATE TABLE Items (name TEXT);',
		"INSERT INTO Items VALUES ('old');",
		'PRAGMA journal_mode=WAL;',
		"INSERT INTO Items VALUES ('new');",
		// the log is gone once the program exits
		`.system cp ${root}/original.sqlite ${copy}`,
		`.system cp ${root}/original.sqlite-wal ${copy}-wal`,
	]);
	expect(pathExists(`${copy}-wal`)).toBe(true);

	expect(querySqlite(copy, 'SELECT name FROM Items')).toEqual([{ name: 'old' }]);
	expect(pathExists(`${copy}-shm`)).toBe(false);
});
