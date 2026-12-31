#!/bin/sh
# Starts Yarnbard. Worlds live in the Worlds folder next to this file, or in the one you name: ./start.sh "/path/to/worlds"
set -e

WORLDS="${1:-}"
[ -n "$WORLDS" ] && case "$WORLDS" in /*) ;; *) WORLDS="$PWD/$WORLDS" ;; esac
cd "$(dirname "$0")"
[ -n "$WORLDS" ] || WORLDS="$PWD/Worlds"

PATH="$HOME/.blood/bin:$PATH"
PORT="${YARNBARD_PORT:-8100}"

if [ ! -x ./yarnbard ] || [ -n "$(find src package.blood package.lock -newer ./yarnbard 2>/dev/null | head -n 1)" ]; then
    if ! command -v blood >/dev/null; then
        echo "Yarnbard needs the Blood compiler, which is not installed. See docs/DEVELOPMENT.md."
        exit 1
    fi
    echo "Building Yarnbard..."
    blood build --dev -o yarnbard
fi

# If another copy of the app holds the port, offer to close it. Other programs are left alone.
OWNER=$(ss -ltnpH "sport = :$PORT" 2>/dev/null || true)
if [ -n "$OWNER" ]; then
    OLD=$(printf '%s' "$OWNER" | sed -n 's/.*"yarnbard",pid=\([0-9]*\).*/\1/p' | head -n 1)
    if [ -z "$OLD" ]; then
        echo "Port $PORT is used by another program. Pick another one with YARNBARD_PORT=8101 ./start.sh"
        exit 1
    fi
    printf "Yarnbard is already open in another window. Close it and start again? [y/N] "
    read -r ANSWER || ANSWER=""
    case "$ANSWER" in
        y|Y|yes|YES) kill "$OLD"; sleep 1 ;;
        *) echo "The one that was open stays open."; exit 0 ;;
    esac
fi

ADDRESSES=$(ip -4 -o addr show scope global 2>/dev/null | awk '$2 !~ /^(docker|br-|veth|virbr)/ {split($4, a, "/"); print a[1]}')
exec ./yarnbard "$WORLDS" $ADDRESSES
