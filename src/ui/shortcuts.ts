import Adw from 'gi://Adw';

const createSection = (title: string, items: readonly Adw.ShortcutsItem[]): Adw.ShortcutsSection => {
	const section = new Adw.ShortcutsSection({ title });
	for (const item of items) {
		section.add(item);
	}
	return section;
};

/**
 * Creates the dialog listing what the picker can do with the keyboard.
 *
 * @returns dialog, yet to be presented
 */
export const createShortcutsDialog = (): Adw.ShortcutsDialog => {
	const dialog = new Adw.ShortcutsDialog();
	dialog.add(
		createSection('Browsers', [
			Adw.ShortcutsItem.new('Open in Selected Browser', 'Return'),
			Adw.ShortcutsItem.new('Open in Numbered Browser', '1...9'),
		]),
	);
	dialog.add(
		createSection('Link', [
			Adw.ShortcutsItem.new('Edit Link', '<Control>l'),
			Adw.ShortcutsItem.new('Copy Link', '<Control>c'),
		]),
	);
	dialog.add(
		createSection('Preferences', [
			Adw.ShortcutsItem.new('Move Browser or Profile Up', '<Alt>Up'),
			Adw.ShortcutsItem.new('Move Browser or Profile Down', '<Alt>Down'),
		]),
	);
	dialog.add(
		createSection('General', [
			Adw.ShortcutsItem.new('Main Menu', 'F10'),
			Adw.ShortcutsItem.new_from_action('Preferences', 'win.preferences'),
			Adw.ShortcutsItem.new_from_action('Keyboard Shortcuts', 'win.shortcuts'),
			Adw.ShortcutsItem.new('Cancel Editing or Close', 'Escape'),
		]),
	);
	return dialog;
};
