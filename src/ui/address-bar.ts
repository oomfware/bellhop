import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

import { splitLink } from '../lib/link-parts.ts';
import { isWebLink } from '../lib/link.ts';

const PLACEHOLDER = 'Enter a link';
// longer domains get cut off, as they would otherwise widen the window
const MAX_DOMAIN_LENGTH = 32;

/** CSS rules that the address bar relies on. */
export const ADDRESS_BAR_RULES = `
.address-bar > button {
	margin: 0;
	font-weight: normal;
}
`;

const setPart = (label: Gtk.Label, text: string): void => {
	label.label = text;
	label.visible = text !== '';
};

/** What the address bar shows and reports to. */
export interface AddressBarOptions {
	/** link to start with, or an empty string */
	text: string;
	/** called when Enter is pressed while editing */
	onActivate: () => void;
	/** called when the copy button is pressed */
	onCopy: () => void;
}

/** Shows a link with its domain standing out, and turns into a text field for editing it. */
export class AddressBar extends Adw.Bin {
	readonly #entry: Gtk.Entry;
	readonly #prefix = new Gtk.Label({ cssClasses: ['dimmed'], singleLineMode: true });
	readonly #domain = new Gtk.Label({ singleLineMode: true });
	readonly #suffix = new Gtk.Label({ cssClasses: ['dimmed'], singleLineMode: true });
	readonly #linkButton: Gtk.Button;
	readonly #copyButton: Gtk.Button;
	readonly #stack = new Gtk.Stack({ transitionType: Gtk.StackTransitionType.CROSSFADE });
	#originalText = '';

	constructor({ text, onActivate, onCopy }: AddressBarOptions) {
		super();

		this.#entry = new Gtk.Entry({
			text,
			placeholderText: PLACEHOLDER,
			inputPurpose: Gtk.InputPurpose.URL,
			// expanding would keep it centered, with a gap opposite the close button. asking for more
			// than there is fills that too
			maxWidthChars: 100,
		});
		this.#entry.connect('changed', () => this.#entry.remove_css_class('error'));
		this.#entry.connect('activate', onActivate);

		// the start of the subdomains and the end of the path matter least
		this.#prefix.ellipsize = Pango.EllipsizeMode.START;
		this.#suffix.ellipsize = Pango.EllipsizeMode.END;
		const link = new Gtk.Box({ halign: Gtk.Align.CENTER });
		link.append(this.#prefix);
		link.append(this.#domain);
		link.append(this.#suffix);

		this.#linkButton = new Gtk.Button({ child: link, hexpand: true });
		this.#linkButton.connect('clicked', () => this.edit());
		this.#copyButton = new Gtk.Button({
			iconName: 'edit-copy-symbolic',
			tooltipText: 'Copy Link',
			focusOnClick: false,
		});
		this.#copyButton.connect('clicked', onCopy);

		const display = new Gtk.Box({ cssClasses: ['linked', 'address-bar'] });
		display.append(this.#linkButton);
		display.append(this.#copyButton);

		this.#stack.add_named(display, 'display');
		this.#stack.add_named(this.#entry, 'edit');
		this.child = this.#stack;

		this.#addFocusHandler();
		this.#updateDisplay();
	}

	/** link as entered, which may not be a valid one */
	get text(): string {
		return this.#entry.text.trim();
	}

	/** whether it is a text field right now */
	get isEditing(): boolean {
		return this.#stack.visibleChildName === 'edit';
	}

	/** Turns into a text field and focuses it. */
	edit(): void {
		if (!this.isEditing) {
			this.#originalText = this.#entry.text;
		}
		this.#stack.visibleChildName = 'edit';
		this.#entry.grab_focus();
	}

	/** Undoes the changes made since editing began. Editing ends once the focus moves elsewhere. */
	revertText(): void {
		this.#entry.text = this.#originalText;
	}

	/**
	 * Checks whether the link can be opened, and if not, marks it as invalid and lets the user edit it.
	 *
	 * @returns whether it is a web link or empty
	 */
	validate(): boolean {
		const { text } = this;
		if (text === '' || isWebLink(text)) {
			return true;
		}
		this.#entry.add_css_class('error');
		this.edit();
		return false;
	}

	#addFocusHandler(): void {
		const controller = new Gtk.EventControllerFocus();
		controller.connect('leave', () => {
			// still focused within the window if the user only switched to another one
			if (this.get_root()?.get_focus()?.is_ancestor(this.#entry) === true) {
				return;
			}
			this.#updateDisplay();
			this.#stack.visibleChildName = 'display';
		});
		this.#entry.add_controller(controller);
	}

	#updateDisplay(): void {
		const { text } = this;
		const parts = splitLink(text) ?? { prefix: text === '' ? PLACEHOLDER : text, domain: '', suffix: '' };
		setPart(this.#prefix, parts.prefix);
		setPart(this.#domain, parts.domain);
		setPart(this.#suffix, parts.suffix);
		const isLong = parts.domain.length > MAX_DOMAIN_LENGTH;
		this.#domain.ellipsize = isLong ? Pango.EllipsizeMode.START : Pango.EllipsizeMode.NONE;

		this.#copyButton.sensitive = text !== '';
		this.#linkButton.update_property(
			[Gtk.AccessibleProperty.LABEL],
			[text === '' ? PLACEHOLDER : `Edit link, ${text}`],
		);
	}

	static {
		GObject.registerClass({ GTypeName: 'BellhopAddressBar' }, this);
	}
}
