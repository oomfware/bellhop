import Soup from 'gi://Soup?version=3.0';

/** Pieces of a link for display, in the order they are read. */
export interface LinkParts {
	/** scheme if it isn't HTTPS, and any subdomains, up to the domain */
	prefix: string;
	/** part of the host that tells who owns the site */
	domain: string;
	/** port, path, query, and fragment */
	suffix: string;
}

const getBaseDomain = (host: string): string => {
	try {
		return Soup.tld_get_base_domain(host) ?? host;
	} catch {
		// IP addresses, local names, and public suffixes have none
		return host;
	}
};

/**
 * Split a web link into parts, so that its domain can stand out. Leaves out credentials, which can pass for a
 * domain.
 *
 * @param link link to split
 * @returns parts of the link, or null if it has no web scheme or no host
 */
export const splitLink = (link: string): LinkParts | null => {
	// browsers treat backslashes as slashes
	const match = /^(https?):\/\/([^/?#\\]+)(.*)$/is.exec(link);
	if (match === null) {
		return null;
	}

	const [, scheme = '', authority = '', rest = ''] = match;
	const address = authority.slice(authority.lastIndexOf('@') + 1);
	const port = /:\d*$/.exec(address)?.[0] ?? '';
	const host = address.slice(0, address.length - port.length).toLowerCase();
	if (host === '') {
		return null;
	}

	const domain = getBaseDomain(host);
	const subdomains = host.slice(0, host.length - domain.length);

	return {
		prefix: (scheme.toLowerCase() === 'http' ? 'http://' : '') + subdomains,
		domain,
		suffix: port + (rest === '/' ? '' : rest),
	};
};
