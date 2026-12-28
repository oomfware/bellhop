import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import { mapDefined, uniqueBy } from '@mary-ext/array-fns';

import type { BrowserProfile, ProfileAvatar } from '../browsers/browser.ts';

const parseColor = (color: string): Gdk.RGBA | null => {
	const rgba = new Gdk.RGBA();
	return rgba.parse(color) ? rgba : null;
};

const toHex = ({ red, green, blue }: Gdk.RGBA): string => {
	return [red, green, blue]
		.map((channel) => {
			return Math.round(channel * 255)
				.toString(16)
				.padStart(2, '0');
		})
		.join('');
};

const pickLegibleColor = ({ red, green, blue }: Gdk.RGBA): string => {
	return 0.299 * red + 0.587 * green + 0.114 * blue > 0.55 ? '000000' : 'ffffff';
};

interface AvatarStyle {
	className: string;
	rule: string;
}

const createAvatarStyle = (avatar: ProfileAvatar): AvatarStyle | undefined => {
	if (avatar.type !== 'color') {
		return undefined;
	}
	const backgroundColor = parseColor(avatar.background);
	if (backgroundColor === null) {
		return undefined;
	}
	const foregroundColor = avatar.foreground === null ? null : parseColor(avatar.foreground);
	const back = toHex(backgroundColor);
	const front = foregroundColor === null ? pickLegibleColor(backgroundColor) : toHex(foregroundColor);
	const className = `profile-${back}-${front}`;
	return { className, rule: `.${className} avatar { background: #${back}; color: #${front}; }` };
};

/**
 * Create a style sheet with the colors of profiles.
 *
 * @param profiles profiles that will be shown
 * @returns CSS rules used by `createProfileAvatar`
 */
export const createAvatarRules = (profiles: readonly BrowserProfile[]): string => {
	const styles = mapDefined(profiles, ({ avatar }) => createAvatarStyle(avatar));

	return uniqueBy(styles, ({ className }) => className)
		.map(({ rule }) => rule)
		.join('\n');
};

const loadPicture = (path: string): Gdk.Texture | null => {
	try {
		return Gdk.Texture.new_from_filename(path);
	} catch (error) {
		if (error instanceof GLib.Error) {
			console.warn(`could not load the profile picture: ${error.message}`);
			return null;
		}

		throw error;
	}
};

/**
 * Create a depiction of a profile.
 *
 * @param profile profile to depict
 * @param size width and height in pixels
 * @returns widget showing the profile's picture or initials
 */
export const createProfileAvatar = (profile: BrowserProfile, size: number): Gtk.Widget => {
	const style = createAvatarStyle(profile.avatar);
	const avatar = new Adw.Avatar({
		size,
		// punctuation would end up in the initials, as in 'Work (Example)'
		text: profile.name.replace(/[^\p{L}\p{N}\p{M}\s]+/gu, ' ').trim() || profile.name,
		showInitials: true,
		customImage: profile.avatar.type === 'picture' ? loadPicture(profile.avatar.path) : null,
		accessibleRole: Gtk.AccessibleRole.PRESENTATION,
	});
	if (style !== undefined) {
		avatar.add_css_class(style.className);
	}

	return avatar;
};
