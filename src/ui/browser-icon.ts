import Gtk from 'gi://Gtk';

import type { Browser } from '../browsers/browser.ts';

/**
 * Create the icon of a browser, to be shown next to its name.
 *
 * @param browser browser to depict
 * @param size width and height in pixels
 * @returns widget showing the icon
 */
export const createBrowserIcon = (browser: Browser, size: number): Gtk.Image => {
	const image = new Gtk.Image({ pixelSize: size, accessibleRole: Gtk.AccessibleRole.PRESENTATION });
	if (browser.icon === null) {
		image.iconName = 'web-browser-symbolic';
	} else {
		image.gicon = browser.icon;
	}
	return image;
};
