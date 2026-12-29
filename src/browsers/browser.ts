import type Gio from 'gi://Gio';
import type GioUnix from 'gi://GioUnix';

/** A profile that links can be opened in. */
export interface BrowserProfile {
	/** what the browser knows the profile by; stays the same if it is renamed */
	id: string;
	/** name given by the user */
	name: string;
	/** how the browser itself depicts the profile */
	avatar: ProfileAvatar;
	/** arguments that make the browser use this profile */
	args: string[];
}

/** Depiction of a profile. */
export type ProfileAvatar = PictureAvatar | ColorAvatar | PlainAvatar;

/** A picture chosen by the user or taken from their account. */
export interface PictureAvatar {
	type: 'picture';
	/** absolute path of the picture */
	path: string;
}

/** The profile's initials in its own colors. */
export interface ColorAvatar {
	type: 'color';
	/** CSS color to put behind the initials */
	background: string;
	/** CSS color of the initials, or null to pick a legible one */
	foreground: string | null;
}

/** The profile's initials, for profiles without anything to tell them apart. */
export interface PlainAvatar {
	type: 'plain';
}

/** An installed browser. */
export interface Browser {
	/** desktop file ID */
	id: string;
	/** localized name */
	name: string;
	/** icon, or null if the desktop file has none */
	icon: Gio.Icon | null;
	/** desktop entry to launch */
	appInfo: GioUnix.DesktopAppInfo;
	/** known profiles; empty if the browser has none or they could not be detected */
	profiles: BrowserProfile[];
}
