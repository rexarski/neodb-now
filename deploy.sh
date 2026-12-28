#!/bin/sh
# Copy the plugin into a vault: ./deploy.sh /path/to/vault  (or set OBSIDIAN_VAULT)
set -eu
cd "$(dirname "$0")"
vault="${1:-${OBSIDIAN_VAULT:-}}"
if [ -z "$vault" ] || [ ! -d "$vault/.obsidian" ]; then
  echo "Usage: ./deploy.sh /path/to/vault (the folder that contains .obsidian)" >&2
  exit 1
fi
dest="$vault/.obsidian/plugins/neodb-now"
mkdir -p "$dest"
cp main.js manifest.json styles.css "$dest/"
echo "Deployed to $dest. Reload Obsidian to pick it up."
