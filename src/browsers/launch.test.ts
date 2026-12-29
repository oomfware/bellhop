import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';

import { expect, it } from 'vitest';

import { useTempDir, waitForFile } from '../test-utils.ts';

import type { BrowserProfile } from './browser.ts';
import { addExecArguments, launch } from './launch.ts';

it('adds arguments ahead of the link', () => {
	expect(addExecArguments('firefox %u', ['--profile', '/a b'])).toBe("firefox '--profile' '/a b' %u");
	expect(addExecArguments('browser %U --flag', ['-x'])).toBe("browser '-x' %U --flag");
	expect(addExecArguments('browser', ['-x'])).toBe("browser '-x' %u");
	expect(addExecArguments('browser %u', [])).toBe('browser %u');
});

it('adds arguments ahead of the file forwarding markers of flatpak', () => {
	expect(addExecArguments('flatpak run --file-forwarding org.example.App @@u %U @@', ['-x'])).toBe(
		"flatpak run --file-forwarding org.example.App '-x' @@u %U @@",
	);
});

it('passes arguments and links to the program unchanged', async () => {
	const directory = useTempDir();
	const script = `${directory}/browser`;
	const output = `${directory}/output`;
	GLib.file_set_contents(
		script,
		`#!/bin/sh\nprintf '%s\\n' "$@" > ${output}.tmp\nmv ${output}.tmp ${output}\n`,
	);
	GLib.chmod(script, 0o755);
	const desktop = `${directory}/browser.desktop`;
	GLib.file_set_contents(
		desktop,
		`[Desktop Entry]\nType=Application\nName=Browser\nDBusActivatable=true\nExec=${script} --flag %U\n`,
	);
	const appInfo = GioUnix.DesktopAppInfo.new_from_filename(desktop);
	if (appInfo === null) {
		throw new Error('invalid desktop file');
	}

	const argument = `/it's 100% "odd" \\ $HOME \`id\` %u`;
	const url = `https://example.com/a'b?c=%20%u&d=$(id)#"e"`;
	const browser = { id: 'browser.desktop', name: 'Browser', icon: null, appInfo, profiles: [] };
	const profile: BrowserProfile = {
		id: 'odd',
		name: 'Odd',
		avatar: { type: 'plain' },
		args: ['--profile', argument],
	};
	launch({ browser, profile }, url, new Gio.AppLaunchContext());

	expect(await waitForFile(output)).toBe(`--flag\n--profile\n${argument}\n${url}\n`);
});
