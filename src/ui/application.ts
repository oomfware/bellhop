import Adw from 'gi://Adw';
import type Gio from 'gi://Gio';
import GObject from 'gi://GObject';

import { partition } from '@mary-ext/array-fns';

import { listBrowsers } from '../browsers/detect.ts';
import { isWebLink } from '../lib/link.ts';

import { PickerWindow } from './window.ts';

/** The GtkApplication, showing a picker for every link it is given. */
export class Application extends Adw.Application {
	/** Sets the keyboard shortcuts for the actions of the picker. */
	vfunc_startup(): void {
		super.vfunc_startup();
		this.set_accels_for_action('win.shortcuts', ['<Control>question']);
	}

	/** Shows a picker for opening a browser without a link. */
	vfunc_activate(): void {
		this.#pick([null]);
	}

	/**
	 * Shows a picker for every link among the arguments.
	 *
	 * @param commandLine invocation of the application, possibly by another process
	 * @returns exit code for the invoking process
	 */
	vfunc_command_line(commandLine: Gio.ApplicationCommandLine): number {
		// the first argument is the program itself
		const args = commandLine.get_arguments().slice(1);
		if (args.length === 0) {
			this.activate();
			return 0;
		}
		const [links, invalid] = partition(args, isWebLink);
		for (const arg of invalid) {
			commandLine.printerr_literal(`'${arg}' is not a web link\n`);
		}
		this.#pick(links);
		return invalid.length === 0 ? 0 : 1;
	}

	#pick(urls: readonly (string | null)[]): void {
		if (urls.length === 0) {
			return;
		}

		const browsers = listBrowsers();
		for (const url of urls) {
			new PickerWindow({ application: this, browsers, url }).present();
		}
	}

	static {
		GObject.registerClass({ GTypeName: 'FoyerApplication' }, this);
	}
}
