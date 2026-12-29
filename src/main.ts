import Gio from 'gi://Gio';

import { APP_ID } from './app-info.ts';

if (ARGV.includes('--list')) {
	const { printBrowsers } = await import('./list.ts');
	printBrowsers();
} else {
	// loaded on demand so that listing browsers works without a display
	const { Application } = await import('./ui/application.ts');
	const application = new Application({
		applicationId: APP_ID,
		// `HANDLES_OPEN` would pass links through GFile, which does not keep all of them intact
		flags: Gio.ApplicationFlags.HANDLES_COMMAND_LINE,
	});

	// a plain `run` would block the promise queue, since this module is already waiting on an import
	await application.runAsync(['bellhop', ...ARGV]);
}
