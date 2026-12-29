import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

import { APP_NAME } from '../app-info.ts';
import { arrangeBrowsers } from '../browsers/arrange.ts';
import type { Browser } from '../browsers/browser.ts';
import { launch, type LaunchTarget } from '../browsers/launch.ts';
import type { ConfigStore } from '../config.ts';
import { getErrorMessage } from '../lib/errors.ts';
import { becomeDefaultBrowser, canBecomeDefaultBrowser } from '../system/default-browser.ts';

import { ADDRESS_BAR_RULES, AddressBar } from './address-bar.ts';
import { createAvatarRules, createProfileAvatar } from './avatar.ts';
import { createBrowserIcon } from './browser-icon.ts';
import { createPreferencesDialog, PREFERENCES_RULES } from './preferences.ts';
import { createShortcutsDialog } from './shortcuts.ts';

const ICON_SIZE = 24;
const MAX_CONTENT_HEIGHT = 640;
const SHORTCUT_COUNT = 9;

const createLabel = (label: string): Gtk.Label =>
	new Gtk.Label({ label, xalign: 0, hexpand: true, ellipsize: Pango.EllipsizeMode.END });

const createTargets = (browsers: readonly Browser[]): LaunchTarget[] => {
	return browsers.flatMap((browser): LaunchTarget[] =>
		browser.profiles.length === 0
			? [{ browser, profile: null }]
			: browser.profiles.map((profile) => ({ browser, profile })),
	);
};

// a lone profile is not worth telling apart
const hasHeading = (browser: Browser): boolean => browser.profiles.length > 1;

const createHeading = (browser: Browser): Gtk.Widget => {
	const box = new Gtk.Box({
		spacing: 12,
		heightRequest: 36,
		marginBottom: 2,
		marginStart: 14,
		marginEnd: 14,
	});
	box.append(createBrowserIcon(browser, ICON_SIZE));
	const label = createLabel(browser.name);
	label.add_css_class('heading');
	box.append(label);
	return box;
};

const createRow = ({ browser, profile }: LaunchTarget, index: number): Gtk.ListBoxRow => {
	const box = new Gtk.Box({ spacing: 12 });
	const shownProfile = hasHeading(browser) ? profile : null;
	if (shownProfile === null) {
		box.append(createBrowserIcon(browser, ICON_SIZE));
	} else {
		box.append(createProfileAvatar(shownProfile, ICON_SIZE));
		box.marginStart = ICON_SIZE + box.spacing;
	}
	box.append(createLabel(shownProfile?.name ?? browser.name));
	if (index < SHORTCUT_COUNT) {
		box.append(new Gtk.Label({ label: String(index + 1), cssClasses: ['dimmed', 'numeric', 'caption'] }));
	}
	const row = new Gtk.ListBoxRow({ child: box });
	row.update_property(
		[Gtk.AccessibleProperty.LABEL],
		[shownProfile === null ? browser.name : `${browser.name}, ${shownProfile.name}`],
	);
	return row;
};

const createMenu = (): Gio.Menu => {
	const menu = new Gio.Menu();
	menu.append('Preferences', 'win.preferences');
	menu.append('Keyboard Shortcuts', 'win.shortcuts');
	return menu;
};

/** What the picker offers. */
export interface PickerOptions {
	/** application that owns the window */
	application: Adw.Application;
	/** detected browsers, including those hidden by the user */
	browsers: readonly Browser[];
	/** decides which browsers to offer, and in which order */
	config: ConfigStore;
	/** link to open, or null to only open a browser */
	url: string | null;
}

/** Window for choosing where to open a link. */
export class PickerWindow extends Adw.ApplicationWindow {
	readonly #browsers: readonly Browser[];
	readonly #config: ConfigStore;
	readonly #addressBar: AddressBar;
	readonly #list = new Gtk.ListBox({
		cssClasses: ['navigation-sidebar'],
		selectionMode: Gtk.SelectionMode.BROWSE,
	});
	readonly #menuButton = new Gtk.MenuButton({
		iconName: 'open-menu-symbolic',
		tooltipText: 'Main Menu',
		menuModel: createMenu(),
		primary: true,
	});
	readonly #content = new Gtk.ScrolledWindow({
		hscrollbarPolicy: Gtk.PolicyType.NEVER,
		propagateNaturalHeight: true,
		maxContentHeight: MAX_CONTENT_HEIGHT,
	});
	readonly #toolbar = new Adw.ToolbarView({ content: this.#content });
	readonly #toastOverlay = new Adw.ToastOverlay({ child: this.#toolbar });
	#targets: LaunchTarget[] = [];

	constructor({ application, browsers, config, url }: PickerOptions) {
		super({ application, title: APP_NAME, defaultWidth: 420, widthRequest: 300, resizable: false });

		this.#browsers = browsers;
		this.#config = config;
		this.#addressBar = new AddressBar({
			text: url ?? '',
			onActivate: () => this.#confirmLink(),
			onCopy: () => this.#copyLink(),
		});

		this.#loadStyle();
		this.#setUpList();
		this.#addActions();
		this.#addKeyBindings();
		this.#addClickHandler();
		this.#addTopBars();
		this.content = this.#toastOverlay;

		this.#showTargets();
		this.#observeConfig();
	}

	// #region layout
	#addTopBars(): void {
		const headerBar = new Adw.HeaderBar({ titleWidget: this.#addressBar });
		headerBar.pack_end(this.#menuButton);
		// the button would keep the focus, making Enter reopen the menu instead of the selected browser.
		// GTK only moves it there after this signal
		this.#menuButton.connect('notify::active', () => {
			if (!this.#menuButton.active) {
				setTimeout(() => this.#focusList(), 0);
			}
		});
		this.#toolbar.add_top_bar(headerBar);
		if (canBecomeDefaultBrowser()) {
			this.#toolbar.add_top_bar(this.#createDefaultBanner());
		}
	}

	#createEmptyPage(): Adw.StatusPage {
		if (this.#browsers.length === 0) {
			return new Adw.StatusPage({
				iconName: 'web-browser-symbolic',
				title: 'No Browsers Found',
				description: 'Install a web browser to open links with it',
			});
		}
		return new Adw.StatusPage({
			iconName: 'web-browser-symbolic',
			title: 'No Browsers Shown',
			description: 'All of them are hidden in the preferences',
			child: new Gtk.Button({
				label: 'Open Preferences',
				actionName: 'win.preferences',
				halign: Gtk.Align.CENTER,
				cssClasses: ['pill'],
			}),
		});
	}

	#createDefaultBanner(): Adw.Banner {
		const banner = new Adw.Banner({
			title: 'Links don’t open here yet',
			buttonLabel: 'Set as Default',
			revealed: true,
		});
		banner.connect('button-clicked', () => {
			try {
				becomeDefaultBrowser();
				banner.revealed = false;
			} catch (error) {
				this.#showToast(getErrorMessage(error));
			}
		});
		return banner;
	}

	#setUpList(): void {
		this.#list.set_header_func((row, before) => {
			const target = this.#targets[row.get_index()];
			const previous = before === null ? undefined : this.#targets[before.get_index()];
			const isFirst = target !== undefined && target.browser !== previous?.browser;
			row.set_header(isFirst && hasHeading(target.browser) ? createHeading(target.browser) : null);
		});
		// the list would call this again while it is being destroyed, when it can no longer run
		this.#onClose(() => this.#list.set_header_func(null));
		this.#list.connect('row-activated', (_list, row) => this.#open(row.get_index()));
	}

	#showTargets(): void {
		this.#targets = createTargets(arrangeBrowsers(this.#browsers, this.#config.current));

		this.#list.remove_all();
		for (const [index, target] of this.#targets.entries()) {
			this.#list.append(createRow(target, index));
		}
		this.#content.child = this.#targets.length === 0 ? this.#createEmptyPage() : this.#list;

		this.#list.select_row(this.#list.get_row_at_index(0));
		if (!this.#addressBar.isEditing) {
			this.#focusList();
		}
	}

	#observeConfig(): void {
		this.#onClose(this.#config.subscribe(() => this.#showTargets()));
	}

	#loadStyle(): void {
		const provider = new Gtk.CssProvider();
		const profiles = this.#browsers.flatMap((browser) => browser.profiles);
		provider.load_from_string(ADDRESS_BAR_RULES + PREFERENCES_RULES + createAvatarRules(profiles));
		const display = this.get_display();
		Gtk.StyleContext.add_provider_for_display(display, provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
		this.#onClose(() => Gtk.StyleContext.remove_provider_for_display(display, provider));
	}

	#onClose(cleanUp: () => void): number {
		// `destroy` is too late, handlers no longer run by then
		return this.connect('close-request', () => {
			cleanUp();
			return Gdk.EVENT_PROPAGATE;
		});
	}

	#showToast(title: string): void {
		this.#toastOverlay.add_toast(new Adw.Toast({ title, useMarkup: false }));
	}
	// #endregion

	// #region actions
	#addActions(): void {
		this.add_action_entries([
			{ name: 'preferences', activate: () => this.#showPreferences() },
			{ name: 'shortcuts', activate: () => this.#showDialog(createShortcutsDialog()) },
		]);
	}

	#showPreferences(): void {
		// the dialog is centered on this window, so it would jump if the list got shorter or longer
		const height = this.#content.get_height();
		this.#content.minContentHeight = height;
		this.#content.maxContentHeight = height;

		const dialog = createPreferencesDialog({ browsers: this.#browsers, config: this.#config });
		dialog.connect('closed', () => {
			this.#content.maxContentHeight = MAX_CONTENT_HEIGHT;
			this.#content.minContentHeight = -1;
		});
		this.#showDialog(dialog);
	}

	#showDialog(dialog: Adw.Dialog): void {
		// it has a window of its own, which would stay open without this one
		const handler = this.#onClose(() => dialog.force_close());
		dialog.connect('closed', () => this.disconnect(handler));
		dialog.present(this);
	}

	#addKeyBindings(): void {
		const controller = new Gtk.EventControllerKey({ propagationPhase: Gtk.PropagationPhase.CAPTURE });
		controller.connect('key-pressed', (_controller, key, _code, state) => {
			// keys pressed in the menu come through here as well
			if (this.#menuButton.active) {
				return Gdk.EVENT_PROPAGATE;
			}
			const isControlHeld = (state & Gdk.ModifierType.CONTROL_MASK) !== 0;
			const { isEditing } = this.#addressBar;
			if (key === Gdk.KEY_Escape) {
				if (isEditing) {
					this.#addressBar.revertText();
					this.#focusList();
				} else {
					this.close();
				}
				return Gdk.EVENT_STOP;
			}
			if (isControlHeld && key === Gdk.KEY_l) {
				this.#addressBar.edit();
				return Gdk.EVENT_STOP;
			}
			if (isControlHeld && key === Gdk.KEY_c && !isEditing && this.#addressBar.text !== '') {
				this.#copyLink();
				return Gdk.EVENT_STOP;
			}
			const digit = Number(String.fromCodePoint(Gdk.keyval_to_unicode(key)));
			if (digit >= 1 && digit <= this.#targets.length && (isControlHeld || !isEditing)) {
				this.#open(digit - 1);
				return Gdk.EVENT_STOP;
			}
			return Gdk.EVENT_PROPAGATE;
		});
		this.add_controller(controller);
	}

	// most of the window can't take the focus, so clicking there would not end editing by itself
	#addClickHandler(): void {
		const gesture = new Gtk.GestureClick({ propagationPhase: Gtk.PropagationPhase.CAPTURE });
		gesture.connect('pressed', (_gesture, _count, x, y) => {
			// the text field's context menu has a surface of its own
			const isInWindow = gesture.get_current_event()?.get_surface() === this.get_surface();
			if (!this.#addressBar.isEditing || !isInWindow) {
				return;
			}
			const clicked = this.pick(x, y, Gtk.PickFlags.DEFAULT);
			if (clicked?.is_ancestor(this.#addressBar) !== true) {
				this.#focusList();
			}
		});
		this.add_controller(gesture);
	}

	#focusList(): void {
		const row = this.#list.get_selected_row();
		if (row === null) {
			this.set_focus(null);
		} else {
			row.grab_focus();
		}
	}

	#copyLink(): void {
		this.get_clipboard().set(this.#addressBar.text);
		this.#showToast('Link copied');
	}

	#confirmLink(): void {
		if (this.#addressBar.validate()) {
			this.#focusList();
		}
	}

	#open(index: number): void {
		const target = this.#targets[index];
		const url = this.#addressBar.text;
		if (target === undefined || !this.#addressBar.validate()) {
			return;
		}
		try {
			launch(target, url === '' ? null : url, this.get_display().get_app_launch_context());
			this.close();
		} catch (error) {
			this.#showToast(getErrorMessage(error));
		}
	}
	// #endregion

	static {
		GObject.registerClass({ GTypeName: 'BellhopPickerWindow' }, this);
	}
}
