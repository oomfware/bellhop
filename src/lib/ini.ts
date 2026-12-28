/** Contents of an INI file: keys and values by section name. */
export type Ini = Map<string, Map<string, string>>;

/**
 * Parse an INI file the way Firefox does, without escape sequences.
 *
 * @param text contents of the file
 * @returns sections in the order they first appear
 */
export const parseIni = (text: string): Ini => {
	const sections: Ini = new Map();

	let section: Map<string, string> | null = null;
	for (const line of text.split('\n').map((part) => part.trim())) {
		if (line === '' || line.startsWith('#') || line.startsWith(';')) {
			continue;
		}

		const heading = /^\[(.*)\]$/.exec(line)?.[1];
		if (heading !== undefined) {
			section = sections.get(heading) ?? new Map<string, string>();
			sections.set(heading, section);
			continue;
		}

		const separator = line.indexOf('=');
		if (separator > 0) {
			section?.set(line.slice(0, separator).trimEnd(), line.slice(separator + 1).trimStart());
		}
	}

	return sections;
};
