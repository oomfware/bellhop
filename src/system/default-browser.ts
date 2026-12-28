import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';

import { DESKTOP_ID } from '../app-info.ts';
import { LINK_TYPES } from '../lib/link.ts';

/**
 * Check whether links are currently opened by something other than this application.
 *
 * @returns whether the application is installed, but does not handle all web links
 */
export const canBecomeDefaultBrowser = (): boolean => {
	return (
		GioUnix.DesktopAppInfo.new(DESKTOP_ID) !== null &&
		LINK_TYPES.some((type) => Gio.AppInfo.get_default_for_type(type, false)?.get_id() !== DESKTOP_ID)
	);
};

/**
 * Make this application open all web links.
 *
 * @throws {GLib.Error} if the preference cannot be saved
 */
export const becomeDefaultBrowser = (): void => {
	const appInfo = GioUnix.DesktopAppInfo.new(DESKTOP_ID);
	for (const type of LINK_TYPES) {
		appInfo?.set_as_default_for_type(type);
	}
};
