/** A browser that keeps its profiles in a known place, whatever its packaging. */
export interface Product {
	/** browser that this one is based on, which decides how profiles are stored */
	family: 'chromium' | 'firefox';
	/** names of the programs that start it */
	programs: readonly string[];
	/** Flatpak application IDs */
	flatpakIds: readonly string[];
	/** names of snaps */
	snapNames: readonly string[];
	/** where profiles can be, relative to the home directory, in order of precedence */
	homePaths: readonly string[];
	/** where profiles can be, relative to `XDG_CONFIG_HOME`, in order of precedence and after `homePaths` */
	configPaths: readonly string[];
}

const PRODUCTS: readonly Product[] = [
	// #region Firefox
	{
		family: 'firefox',
		programs: [
			'firefox',
			'firefox-bin',
			'firefox-beta',
			'firefox-developer-edition',
			'firefox-devedition',
			'firefox-esr',
			'firefox-nightly',
		],
		flatpakIds: ['org.mozilla.firefox'],
		snapNames: ['firefox'],
		homePaths: ['.mozilla/firefox'],
		configPaths: ['mozilla/firefox'],
	},
	{
		family: 'firefox',
		programs: ['librewolf'],
		flatpakIds: ['io.gitlab.librewolf-community'],
		snapNames: [],
		homePaths: ['.librewolf'],
		configPaths: ['librewolf/librewolf'],
	},
	{
		family: 'firefox',
		programs: ['zen', 'zen-bin', 'zen-browser', 'zen-twilight'],
		flatpakIds: ['app.zen_browser.zen'],
		snapNames: [],
		homePaths: ['.zen'],
		configPaths: ['zen'],
	},
	{
		family: 'firefox',
		programs: ['waterfox', 'waterfox-g'],
		flatpakIds: ['net.waterfox.waterfox'],
		snapNames: [],
		homePaths: ['.waterfox'],
		configPaths: [],
	},
	{
		family: 'firefox',
		programs: ['floorp'],
		flatpakIds: ['one.ablaze.floorp'],
		snapNames: ['floorp'],
		homePaths: ['.floorp'],
		configPaths: ['floorp'],
	},
	{
		family: 'firefox',
		programs: ['icecat'],
		flatpakIds: [],
		snapNames: [],
		homePaths: ['.mozilla/icecat'],
		configPaths: [],
	},
	// #endregion

	// #region Chromium
	{
		family: 'chromium',
		programs: ['chromium', 'chromium-browser', 'ungoogled-chromium'],
		flatpakIds: ['org.chromium.Chromium', 'io.github.ungoogled_software.ungoogled_chromium'],
		snapNames: ['chromium'],
		homePaths: [],
		configPaths: ['chromium'],
	},
	{
		family: 'chromium',
		programs: ['google-chrome', 'google-chrome-stable'],
		flatpakIds: ['com.google.Chrome'],
		snapNames: [],
		homePaths: [],
		configPaths: ['google-chrome'],
	},
	{
		family: 'chromium',
		programs: ['google-chrome-beta'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['google-chrome-beta'],
	},
	{
		family: 'chromium',
		programs: ['google-chrome-unstable'],
		flatpakIds: ['com.google.ChromeDev'],
		snapNames: [],
		homePaths: [],
		configPaths: ['google-chrome-unstable'],
	},
	{
		family: 'chromium',
		programs: ['google-chrome-canary'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['google-chrome-canary'],
	},
	{
		family: 'chromium',
		programs: ['brave', 'brave-browser', 'brave-browser-stable'],
		flatpakIds: ['com.brave.Browser'],
		snapNames: ['brave'],
		homePaths: [],
		configPaths: ['BraveSoftware/Brave-Browser'],
	},
	{
		family: 'chromium',
		programs: ['brave-beta', 'brave-browser-beta'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['BraveSoftware/Brave-Browser-Beta'],
	},
	{
		family: 'chromium',
		programs: ['brave-nightly', 'brave-browser-nightly'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['BraveSoftware/Brave-Browser-Nightly'],
	},
	{
		family: 'chromium',
		programs: ['brave-origin', 'brave-origin-stable'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['BraveSoftware/Brave-Origin'],
	},
	{
		family: 'chromium',
		programs: ['brave-origin-beta'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['BraveSoftware/Brave-Origin-Beta'],
	},
	{
		family: 'chromium',
		programs: ['brave-origin-nightly'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['BraveSoftware/Brave-Origin-Nightly'],
	},
	{
		family: 'chromium',
		programs: ['vivaldi', 'vivaldi-stable'],
		flatpakIds: ['com.vivaldi.Vivaldi'],
		snapNames: ['vivaldi'],
		homePaths: [],
		configPaths: ['vivaldi'],
	},
	{
		family: 'chromium',
		programs: ['vivaldi-snapshot'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['vivaldi-snapshot'],
	},
	{
		family: 'chromium',
		programs: ['microsoft-edge', 'microsoft-edge-stable'],
		flatpakIds: ['com.microsoft.Edge'],
		snapNames: [],
		homePaths: [],
		configPaths: ['microsoft-edge'],
	},
	{
		family: 'chromium',
		programs: ['microsoft-edge-beta'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['microsoft-edge-beta'],
	},
	{
		family: 'chromium',
		programs: ['microsoft-edge-dev'],
		flatpakIds: ['com.microsoft.EdgeDev'],
		snapNames: [],
		homePaths: [],
		configPaths: ['microsoft-edge-dev'],
	},
	{
		family: 'chromium',
		programs: ['microsoft-edge-canary'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['microsoft-edge-canary'],
	},
	{
		family: 'chromium',
		programs: ['opera', 'opera-stable'],
		flatpakIds: ['com.opera.Opera'],
		snapNames: ['opera'],
		homePaths: [],
		configPaths: ['opera'],
	},
	{
		family: 'chromium',
		programs: ['opera-beta'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['opera-beta'],
	},
	{
		family: 'chromium',
		programs: ['opera-developer'],
		flatpakIds: [],
		snapNames: ['opera-developer'],
		homePaths: [],
		configPaths: ['opera-developer'],
	},
	{
		family: 'chromium',
		programs: ['helium', 'helium-browser'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['net.imput.helium'],
	},
	{
		family: 'chromium',
		programs: ['thorium', 'thorium-browser'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['thorium'],
	},
	{
		family: 'chromium',
		programs: ['yandex-browser', 'yandex-browser-stable'],
		flatpakIds: ['ru.yandex.Browser'],
		snapNames: [],
		homePaths: [],
		configPaths: ['yandex-browser'],
	},
	{
		family: 'chromium',
		programs: ['yandex-browser-beta'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['yandex-browser-beta'],
	},
	{
		family: 'chromium',
		programs: ['slimjet', 'flashpeak-slimjet'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['slimjet'],
	},
	{
		family: 'chromium',
		programs: ['browseros'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['browser-os'],
	},
	{
		family: 'chromium',
		programs: ['naver-whale', 'naver-whale-stable', 'whale'],
		flatpakIds: [],
		snapNames: [],
		homePaths: [],
		configPaths: ['naver-whale'],
	},
	// #endregion
];

/** How a browser is installed, which decides where its data is. */
export type Installation =
	| { type: 'native'; program: string }
	| { type: 'flatpak'; appId: string }
	| { type: 'snap'; name: string };

/**
 * Identify an installed browser.
 *
 * @param installation how the browser is installed
 * @returns matching browser, or null if it is not a known one
 */
export const findProduct = (installation: Installation): Product | null => {
	const matches = (product: Product): boolean => {
		switch (installation.type) {
			case 'native': {
				return product.programs.includes(installation.program);
			}
			case 'flatpak': {
				return product.flatpakIds.includes(installation.appId);
			}
			case 'snap': {
				return product.snapNames.includes(installation.name);
			}
		}
	};

	return PRODUCTS.find(matches) ?? null;
};
