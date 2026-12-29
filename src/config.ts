import GLib from 'gi://GLib';

import * as v from 'valibot';

import { DEFAULT_ARRANGEMENT, type Arrangement } from './lib/arrangement.ts';
import { getErrorMessage } from './lib/errors.ts';
import { readTextFileIfExists, writeTextFile } from './lib/fs.ts';

// #region schema
// everything has a fallback, so that one mistake in the file does not discard the rest of it
const idsSchema = v.fallback(
	v.pipe(
		v.array(v.string()),
		v.transform((ids): readonly string[] => [...new Set(ids)]),
	),
	() => [],
);

const arrangementSchema = v.fallback(v.object({ order: idsSchema, hidden: idsSchema }), DEFAULT_ARRANGEMENT);

const configSchema = v.object({
	/** arrangement of the browsers */
	browsers: arrangementSchema,
	/** arrangements of the profiles, by the ID of their browser */
	profiles: v.fallback(
		v.pipe(
			v.record(v.string(), arrangementSchema),
			v.transform((profiles): ReadonlyMap<string, Arrangement> => new Map(Object.entries(profiles))),
		),
		() => new Map(),
	),
});

/** What the user has set up. */
export type Config = v.InferOutput<typeof configSchema>;

const DEFAULT_CONFIG = v.parse(configSchema, {});

/**
 * Parse the contents of the configuration file.
 *
 * @param text JSON to parse
 * @returns configuration, with defaults in place of anything missing or invalid
 * @throws {SyntaxError} if the text is not JSON
 * @throws {v.ValiError} if the text is not a JSON object
 */
export const parseConfig = (text: string): Config => v.parse(configSchema, JSON.parse(text));

/**
 * Get the contents of the configuration file.
 *
 * @param config configuration to store
 * @returns JSON accepted by `parseConfig`
 */
export const serializeConfig = ({ browsers, profiles }: Config): string => {
	return `${JSON.stringify({ browsers, profiles: Object.fromEntries(profiles) }, null, '\t')}\n`;
};
// #endregion

/** The configuration, kept in a file. */
export class ConfigStore {
	readonly #path: string;
	readonly #listeners = new Set<() => void>();
	#current = DEFAULT_CONFIG;

	/**
	 * Loads the configuration, falling back to the defaults if there is none or it is unusable.
	 *
	 * @param path absolute path of the file, which may not exist yet
	 */
	constructor(path: string) {
		this.#path = path;
		try {
			this.#current = parseConfig(readTextFileIfExists(path) ?? '{}');
		} catch (error) {
			console.warn(`could not read '${path}': ${getErrorMessage(error)}`);
		}
	}

	/** configuration in effect */
	get current(): Config {
		return this.#current;
	}

	/**
	 * Replaces the configuration. It takes effect even if it can't be saved.
	 *
	 * @param config configuration to use from now on
	 * @throws {GLib.Error} if the file cannot be written
	 */
	update(config: Config): void {
		this.#current = config;
		for (const listener of this.#listeners) {
			listener();
		}
		writeTextFile(this.#path, serializeConfig(config));
	}

	/**
	 * Observes changes to the configuration.
	 *
	 * @param listener called after every change
	 * @returns function that stops observing
	 */
	subscribe(listener: () => void): () => void {
		this.#listeners.add(listener);
		return () => {
			this.#listeners.delete(listener);
		};
	}
}

/**
 * Get where the configuration of the user is.
 *
 * @returns absolute path of the file, which may not exist
 */
export const getConfigPath = (): string => {
	return GLib.build_filenamev([GLib.get_user_config_dir(), 'bellhop', 'config.json']);
};
