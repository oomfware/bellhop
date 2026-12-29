import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import { getProfileArrangement, hasSeveralProfiles, sortBrowsers } from '../browsers/arrange.ts';
import type { Browser } from '../browsers/browser.ts';
import type { Config, ConfigStore } from '../config.ts';
import { withHidden, withOrder, withoutHidden, type Arrangement } from '../lib/arrangement.ts';
import { getErrorMessage } from '../lib/errors.ts';

import { createProfileAvatar } from './avatar.ts';
import { createBrowserIcon } from './browser-icon.ts';
import { createDragHandle, createMoveButton, makeReorderable, REORDERABLE_RULES } from './reorderable.ts';

const ICON_SIZE = 24;

/** CSS rules that the preferences rely on. */
export const PREFERENCES_RULES = `
${REORDERABLE_RULES}
.expand-button image {
	transition: transform 200ms;
}
row.expander:checked .expand-button image {
	transform: rotate(180deg);
}
`;

/** What the preferences are about. */
export interface PreferencesOptions {
	/** detected browsers, including hidden ones */
	browsers: readonly Browser[];
	/** configuration to change */
	config: ConfigStore;
}

/** Something that can be hidden and moved. */
interface Item {
	id: string;
	row: Adw.ActionRow | Adw.ExpanderRow;
	icon: Gtk.Widget;
}

interface ItemListOptions {
	list: Gtk.ListBox;
	items: readonly Item[];
	/** gets the arrangement in effect */
	getArrangement: () => Arrangement;
	/** called with the new arrangement after every change */
	onChange: (arrangement: Arrangement) => void;
}

const findByClass = (widget: Gtk.Widget, className: string): Gtk.Widget | null => {
	for (let child = widget.get_first_child(); child !== null; child = child.get_next_sibling()) {
		const found = child.has_css_class(className) ? child : findByClass(child, className);
		if (found !== null) {
			return found;
		}
	}
	return null;
};

const createExpandButton = (row: Adw.ExpanderRow): Gtk.Button => {
	const button = new Gtk.Button({
		iconName: 'go-down-symbolic',
		tooltipText: 'Profiles',
		valign: Gtk.Align.CENTER,
		cssClasses: ['flat', 'expand-button'],
	});
	button.connect('clicked', () => {
		row.expanded = !row.expanded;
	});
	const update = (): void => {
		// not a boolean, as it could also be undefined
		button.update_state([Gtk.AccessibleState.EXPANDED], [Number(row.expanded)]);
	};
	row.connect('notify::expanded', update);
	update();
	row.bind_property('enable-expansion', button, 'sensitive', GObject.BindingFlags.SYNC_CREATE);
	return button;
};

const setUpItems = ({ list, items, getArrangement, onChange }: ItemListOptions): void => {
	const rows = items.map(({ id, row, icon }) => {
		const handle = createDragHandle();
		// the kinds of rows disagree about the order and spacing of what is added one by one
		const start = new Gtk.Box({ spacing: 12 });
		start.append(handle);
		start.append(icon);
		row.add_prefix(start);

		const toggle = new Gtk.Switch({
			active: !getArrangement().hidden.includes(id),
			valign: Gtk.Align.CENTER,
		});
		toggle.update_property([Gtk.AccessibleProperty.LABEL], [row.title]);
		toggle.connect('notify::active', () => {
			const change = toggle.active ? withoutHidden : withHidden;
			onChange(change(getArrangement(), id));
		});

		const end = new Gtk.Box({ spacing: 6 });
		if (row instanceof Adw.ExpanderRow) {
			end.append(createExpandButton(row));
			toggle.bind_property('active', row, 'enable-expansion', GObject.BindingFlags.SYNC_CREATE);
		} else {
			row.activatableWidget = toggle;
		}
		end.append(toggle);
		end.append(createMoveButton());
		row.add_suffix(end);

		return { id, row, handle };
	});
	makeReorderable({ list, rows, onReorder: (ids) => onChange(withOrder(getArrangement(), ids)) });
};

/**
 * Create the dialog for changing the preferences.
 *
 * @param options what the preferences are about
 * @returns dialog, yet to be presented
 */
export const createPreferencesDialog = ({ browsers, config }: PreferencesOptions): Adw.PreferencesDialog => {
	const dialog = new Adw.PreferencesDialog({ contentHeight: 600 });

	const updateConfig = (changes: Partial<Config>): void => {
		try {
			config.update({ ...config.current, ...changes });
		} catch (error) {
			dialog.add_toast(new Adw.Toast({ title: getErrorMessage(error), useMarkup: false }));
		}
	};

	const addProfileRows = (browserRow: Adw.ExpanderRow, browser: Browser): void => {
		const items = browser.profiles.map((profile): Item => {
			const row = new Adw.ActionRow({ title: profile.name, useMarkup: false });
			browserRow.add_row(row);
			return { id: profile.id, row, icon: createProfileAvatar(profile, ICON_SIZE) };
		});
		// the row does not give access to its list otherwise
		const list = items[0]?.row.get_parent();
		if (!(list instanceof Gtk.ListBox)) {
			throw new Error('the profiles are not in a list');
		}

		setUpItems({
			list,
			items,
			getArrangement: () => getProfileArrangement(config.current, browser),
			onChange: (arrangement) => {
				updateConfig({ profiles: new Map(config.current.profiles).set(browser.id, arrangement) });
			},
		});
	};

	const createBrowserItem = (browser: Browser): Item => {
		const { id, name, profiles } = browser;
		const icon = createBrowserIcon(browser, ICON_SIZE);
		if (!hasSeveralProfiles(browser)) {
			return { id, row: new Adw.ActionRow({ title: name, useMarkup: false }), icon };
		}

		const row = new Adw.ExpanderRow({
			title: name,
			subtitle: `${profiles.length} profiles`,
			useMarkup: false,
		});
		// can't be moved, and at the end of the row, it would push the switch out of line with other rows
		const arrow = findByClass(row, 'expander-row-arrow');
		if (arrow !== null) {
			arrow.visible = false;
		}
		addProfileRows(row, browser);
		return { id, row, icon };
	};

	const list = new Gtk.ListBox({ cssClasses: ['boxed-list'], selectionMode: Gtk.SelectionMode.NONE });
	const items = sortBrowsers(browsers, config.current).map(createBrowserItem);
	for (const { row } of items) {
		list.append(row);
	}
	setUpItems({
		list,
		items,
		getArrangement: () => config.current.browsers,
		onChange: (arrangement) => updateConfig({ browsers: arrangement }),
	});

	const group = new Adw.PreferencesGroup({
		title: 'Browsers',
		description:
			items.length === 0
				? 'Install a web browser to open links with it'
				: 'Choose what to offer for opening links, and in which order',
	});
	group.add(list);
	const page = new Adw.PreferencesPage();
	page.add(group);
	dialog.add(page);
	return dialog;
};
