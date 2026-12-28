import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import { expect, it } from 'vitest';

import { useTempDir, writeFile } from '../test-utils.ts';

import { findFirefoxInstallDir, parseProgramCommand } from './program.ts';

it('finds the program of a desktop entry', () => {
	expect(parseProgramCommand('/usr/bin/brave %U')).toEqual({ program: '/usr/bin/brave', isPinned: false });
	expect(parseProgramCommand('env A=1 /snap/bin/firefox %u')).toEqual({
		program: '/snap/bin/firefox',
		isPinned: false,
	});
	expect(parseProgramCommand('')).toBe(null);
	expect(parseProgramCommand('"unterminated')).toBe(null);
});

it('recognizes commands made for a single profile or web app', () => {
	const isPinned = (exec: string): boolean | undefined => parseProgramCommand(exec)?.isPinned;
	expect(isPinned('helium --profile-directory="Profile 1" %U')).toBe(true);
	expect(isPinned('firefox --profile "/a b" %u')).toBe(true);
	expect(isPinned('firefox -P work %u')).toBe(true);
	expect(isPinned('chromium --app=https://example.com')).toBe(true);
	expect(isPinned('firefox --private-window %u')).toBe(false);
});

it('finds where Firefox is installed through links and scripts', () => {
	const root = useTempDir();
	const installDir = `${root}/lib/firefox`;
	writeFile(`${installDir}/application.ini`, '');
	writeFile(`${installDir}/firefox`, '');
	writeFile(`${root}/bin/script`, `#!/bin/sh\nexec ${installDir}/firefox "$@"\n`);
	writeFile(`${root}/bin/unrelated`, '#!/bin/sh\nexec /bin/true "$@"\n');
	Gio.File.new_for_path(`${root}/bin/link`).make_symbolic_link('../lib/firefox/firefox', null);
	for (const path of ['lib/firefox/firefox', 'bin/script', 'bin/unrelated']) {
		GLib.chmod(`${root}/${path}`, 0o755);
	}

	expect(findFirefoxInstallDir(`${installDir}/firefox`)).toBe(installDir);
	expect(findFirefoxInstallDir(`${root}/bin/link`)).toBe(installDir);
	expect(findFirefoxInstallDir(`${root}/bin/script`)).toBe(installDir);
	expect(findFirefoxInstallDir(`${root}/bin/unrelated`)).toBe(null);
	expect(findFirefoxInstallDir(`${root}/bin/missing`)).toBe(null);
});
