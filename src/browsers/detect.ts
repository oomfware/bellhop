import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';

import { mapDefined, uniqueBy } from '@mary-ext/array-fns';

import { DESKTOP_ID } from '../app-info.ts';
import { getErrorMessage } from '../lib/errors.ts';
import { LINK_TYPES } from '../lib/link.ts';

import type { Browser, BrowserProfile } from './browser.ts';
import { listChromiumProfiles } from './chromium.ts';
import { findDataDir, getUserDirs, type DataDir } from './data-dir.ts';
import { listFirefoxProfiles } from './firefox.ts';
import { findProduct, type Installation, type Product } from './products.ts';
import { findFirefoxInstallDir, parseProgramCommand, type ProgramCommand } from './program.ts';

// opening a link in another picker would only ask again
const PICKER_IDS: ReadonlySet<string | null> = new Set([
	DESKTOP_ID,
	'io.github.alyraffauf.Switchyard.desktop',
	're.sonny.Junction.desktop',
]);

interface Candidate {
	appInfo: GioUnix.DesktopAppInfo;
	/** whether the entry was made for a single profile or web app */
	isPinned: boolean;
	product: Product | null;
	dataDir: DataDir | null;
	/** where a browser based on Firefox is installed, if known */
	installDir: string | null;
}

const getInstallation = (
	appInfo: GioUnix.DesktopAppInfo,
	command: ProgramCommand | null,
): Installation | null => {
	const appId = appInfo.get_string('X-Flatpak');
	if (appId !== null) {
		return { type: 'flatpak', appId };
	}

	const name = appInfo.get_string('X-SnapInstanceName');
	if (name !== null) {
		return { type: 'snap', name };
	}

	return command === null ? null : { type: 'native', program: GLib.path_get_basename(command.program) };
};

const createCandidate = (appInfo: GioUnix.DesktopAppInfo): Candidate => {
	const command = parseProgramCommand(appInfo.get_string('Exec') ?? '');
	const installation = getInstallation(appInfo, command);
	const product = installation === null ? null : findProduct(installation);
	const isNativeFirefox = installation?.type === 'native' && product?.family === 'firefox';

	return {
		appInfo,
		isPinned: command?.isPinned ?? false,
		product,
		dataDir:
			installation === null || product === null ? null : findDataDir(product, installation, getUserDirs()),
		installDir: isNativeFirefox && command !== null ? findFirefoxInstallDir(command.program) : null,
	};
};

const listLinkHandlers = (): GioUnix.DesktopAppInfo[] => {
	const appInfos = LINK_TYPES.flatMap((type) => Gio.AppInfo.get_recommended_for_type(type));

	return uniqueBy(appInfos, (appInfo) => appInfo.get_id()).filter(
		(appInfo): appInfo is GioUnix.DesktopAppInfo => {
			return (
				appInfo instanceof GioUnix.DesktopAppInfo &&
				// some browsers install a second, hidden entry
				appInfo.should_show() &&
				!PICKER_IDS.has(appInfo.get_id())
			);
		},
	);
};

const listProfiles = (candidate: Candidate, candidates: readonly Candidate[]): BrowserProfile[] => {
	const { isPinned, product, dataDir, installDir } = candidate;

	if (product === null || dataDir === null || isPinned) {
		return [];
	}

	switch (product.family) {
		case 'chromium': {
			return listChromiumProfiles(dataDir.root);
		}
		case 'firefox': {
			const otherInstallDirs = mapDefined(candidates, (other) => {
				return other.dataDir?.root === dataDir.root && other.installDir !== installDir
					? (other.installDir ?? undefined)
					: undefined;
			});

			return listFirefoxProfiles({ data: dataDir, otherInstallDirs });
		}
	}
};

/**
 * List the installed browsers with their profiles.
 *
 * @returns browsers in the user's order of preference
 */
export const listBrowsers = (): Browser[] => {
	const candidates = listLinkHandlers().map(createCandidate);

	// launchers made by hand for a single profile are redundant once that browser's profiles are listed
	const listedRoots = new Set(
		mapDefined(candidates, ({ isPinned, dataDir }) => (isPinned ? undefined : dataDir?.root)),
	);

	return mapDefined(candidates, (candidate): Browser | undefined => {
		const { appInfo, isPinned, dataDir } = candidate;

		if (isPinned && dataDir !== null && listedRoots.has(dataDir.root)) {
			return undefined;
		}

		const name = appInfo.get_name();

		let profiles: BrowserProfile[] = [];
		try {
			profiles = listProfiles(candidate, candidates);
		} catch (error) {
			console.warn(`could not read the profiles of ${name}: ${getErrorMessage(error)}`);
		}

		return { id: appInfo.get_id() ?? name, name, icon: appInfo.get_icon(), appInfo, profiles };
	});
};
