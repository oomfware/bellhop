import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Graphene from 'gi://Graphene';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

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
	return { className, rule: `avatar.${className} { background: #${back}; color: #${front}; }` };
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

// #region initials
// punctuation would end up in the initials, as in 'Work (Example)'
const stripPunctuation = (name: string): string => {
	return name.replace(/[^\p{L}\p{N}\p{M}\s]+/gu, ' ').trim() || name;
};

const getInitials = (text: string): string[] => {
	const words = text.trim().normalize('NFC').toUpperCase().split(/\s+/);
	const shown = words.length > 1 ? [words[0], words[words.length - 1]] : words;
	return shown.map(([letter = '']) => letter);
};

// picks the same `avatar.color1` to `avatar.color14` as `Adw.Avatar`, which goes by `g_str_hash`
const pickColorClass = (text: string): string => {
	let hash = 5381;
	for (const byte of new Int8Array(new TextEncoder().encode(text))) {
		hash = (Math.imul(hash, 33) + byte) >>> 0;
	}
	return `color${(hash % 14) + 1}`;
};

const createInitialsLayout = (widget: Gtk.Widget, text: string, fontSize: number): Pango.Layout => {
	const layout = widget.create_pango_layout(text);
	const font = layout.get_context().get_font_description()?.copy() ?? new Pango.FontDescription();
	font.set_absolute_size(fontSize * Pango.SCALE);
	layout.set_font_description(font);
	return layout;
};

// `Adw.Avatar` centers the line including the empty space around the letters, then rounds down to
// whole pixels, which leaves small initials visibly off-center
class InitialsAvatar extends Gtk.Widget {
	readonly #initials: readonly string[];

	constructor(initials: readonly string[], size: number) {
		super({
			accessibleRole: Gtk.AccessibleRole.PRESENTATION,
			halign: Gtk.Align.CENTER,
			valign: Gtk.Align.CENTER,
			widthRequest: size,
			heightRequest: size,
		});
		this.#initials = initials;
	}

	vfunc_snapshot(snapshot: Gtk.Snapshot): void {
		const size = this.get_width();
		// pairs are slightly smaller to fit the circle. capitals of 6px and below would get their tops
		// cut off, as hinting makes them taller than GTK expects
		const capHeight = size * (this.#initials.length > 1 ? 5 / 16 : 1 / 3);
		const [reference] = createInitialsLayout(this, 'X', 100).get_extents();
		const fontSize = (capHeight * 100 * Pango.SCALE) / reference!.height;

		const layout = createInitialsLayout(this, this.#initials.join(''), fontSize);
		const [ink] = layout.get_extents();
		const x = size / 2 - (ink!.x + ink!.width / 2) / Pango.SCALE;
		// based on capitals instead of the ink, or accents and tails would push the letters around
		const y = (size + capHeight) / 2 - layout.get_baseline() / Pango.SCALE;
		snapshot.translate(new Graphene.Point({ x, y }));
		snapshot.append_layout(layout, this.get_color());
	}

	static {
		GObject.registerClass({ GTypeName: 'BellhopInitialsAvatar', CssName: 'avatar' }, this);
	}
}
// #endregion

/**
 * Create a depiction of a profile.
 *
 * @param profile profile to depict
 * @param size width and height in pixels
 * @returns widget showing the profile's picture or initials
 */
export const createProfileAvatar = ({ name, avatar }: BrowserProfile, size: number): Gtk.Widget => {
	const picture = avatar.type === 'picture' ? loadPicture(avatar.path) : null;
	if (picture !== null) {
		return new Adw.Avatar({
			size,
			customImage: picture,
			accessibleRole: Gtk.AccessibleRole.PRESENTATION,
		});
	}

	const text = stripPunctuation(name);
	const initials = new InitialsAvatar(getInitials(text), size);
	const style = createAvatarStyle(avatar);
	if (style !== undefined) {
		initials.add_css_class(style.className);
	} else {
		initials.add_css_class(pickColorClass(text));
		// white letters, which `Adw.Avatar` also uses at small sizes
		initials.add_css_class('contrasted');
	}
	return initials;
};
