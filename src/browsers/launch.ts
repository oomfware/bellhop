import type Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';

import type { Browser, BrowserProfile } from './browser.ts';

const URL_FIELD = /(?:@@u?\s+)?%[uUfF]/;

// Firefox prefers these over its arguments. they are set if the picker was started by Firefox
const FIREFOX_VARIABLES = [
	'MOZ_NEW_INSTANCE',
	'SELECTABLE_PROFILE_RESET_PATH',
	'SELECTABLE_PROFILE_RESET_STORE_ID',
	'XRE_PROFILE_LOCAL_PATH',
	'XRE_PROFILE_PATH',
];

// GLib parses commands like a shell does, after replacing the fields that start with `%`
const quoteExecArgument = (argument: string): string => GLib.shell_quote(argument).replaceAll('%', '%%');

/**
 * Add arguments to the `Exec` value of a desktop entry, ahead of where links go.
 *
 * @param exec value of the `Exec` key
 * @param args literal arguments to add
 * @returns value that accepts links and passes the arguments
 */
export const addExecArguments = (exec: string, args: readonly string[]): string => {
	const added = args.map(quoteExecArgument);
	const field = URL_FIELD.exec(exec);
	if (field === null) {
		return [exec.trim(), ...added, '%u'].join(' ');
	}

	// flatpak only translates links between its `@@u` and `@@` markers
	return `${exec.slice(0, field.index)}${added.map((argument) => `${argument} `).join('')}${exec.slice(field.index)}`;
};

const createLaunchEntry = (browser: Browser, args: readonly string[]): GioUnix.DesktopAppInfo => {
	const path = browser.appInfo.get_filename();
	if (path === null) {
		throw new Error(`${browser.name} has no desktop file`);
	}

	const group = GLib.KEY_FILE_DESKTOP_GROUP;
	const keyFile = new GLib.KeyFile();
	keyFile.load_from_file(path, GLib.KeyFileFlags.KEEP_TRANSLATIONS);
	const exec = keyFile.get_string(group, GLib.KEY_FILE_DESKTOP_KEY_EXEC);
	keyFile.set_string(group, GLib.KEY_FILE_DESKTOP_KEY_EXEC, addExecArguments(exec, args));
	// D-Bus activation would ignore the command above
	keyFile.set_boolean(group, GLib.KEY_FILE_DESKTOP_KEY_DBUS_ACTIVATABLE, false);
	// without this, the browser gets no activation token and may open behind other windows
	keyFile.set_boolean(group, GLib.KEY_FILE_DESKTOP_KEY_STARTUP_NOTIFY, true);

	const appInfo = GioUnix.DesktopAppInfo.new_from_keyfile(keyFile);
	if (appInfo === null) {
		throw new Error(`the desktop file of ${browser.name} is invalid`);
	}

	return appInfo;
};

/** Where to open a link. */
export interface LaunchTarget {
	/** browser to launch */
	browser: Browser;
	/** profile to use, or null if the browser has no known ones */
	profile: BrowserProfile | null;
}

/**
 * Open a link in a browser.
 *
 * @param target browser and profile to use
 * @param url link to open, or null to only open the browser
 * @param context context providing the activation token; its environment is changed
 * @throws {GLib.Error} if the browser cannot be started
 * @throws {Error} if the desktop file of the browser is unusable
 */
export const launch = (target: LaunchTarget, url: string | null, context: Gio.AppLaunchContext): void => {
	for (const variable of FIREFOX_VARIABLES) {
		context.unsetenv(variable);
	}

	const entry = createLaunchEntry(target.browser, target.profile?.args ?? []);

	entry.launch_uris(url === null ? [] : [url], context);
};
