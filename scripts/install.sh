#!/bin/sh
# install or remove Bellhop
#
# usage: install.sh [--uninstall]
#
# environment:
#   PREFIX    where to install (default: /usr/local)
#   DESTDIR   staging directory for packaging
set -eu

prefix=${PREFIX:-/usr/local}
destdir=${DESTDIR:-}
source=$(dirname "$(dirname "$(readlink -f "$0")")")

id=dev.oomfware.Bellhop
bin="$destdir$prefix/bin/bellhop"
lib="$destdir$prefix/lib/bellhop"
desktop="$destdir$prefix/share/applications/$id.desktop"
icon="$destdir$prefix/share/icons/hicolor/scalable/apps/$id.svg"

update_caches() {
	if [ -n "$destdir" ]; then
		return
	fi
	if command -v gtk-update-icon-cache > /dev/null; then
		gtk-update-icon-cache -qtf "$prefix/share/icons/hicolor" || true
	fi
	# links are only offered to applications in this cache
	if command -v update-desktop-database > /dev/null; then
		update-desktop-database -q "$prefix/share/applications" || true
	fi
}

if [ "${1:-}" = --uninstall ]; then
	rm -rf "$lib"
	rm -f "$bin" "$desktop" "$icon"
	update_caches
	exit 0
fi

if [ ! -e "$source/dist/main.js" ]; then
	echo "nothing to install; run 'pnpm run build' first" >&2
	exit 1
fi

umask 022
rm -rf "$lib"
install -d "$lib" "$(dirname "$bin")"
install -m644 "$source"/dist/*.js "$lib"
printf '#!/bin/sh\nexec gjs -m "%s/lib/bellhop/main.js" "$@"\n' "$prefix" > "$bin"
chmod 755 "$bin"
install -Dm644 "$source/data/$id.desktop" "$desktop"
install -Dm644 "$source/data/$id.svg" "$icon"

update_caches
