#!/usr/bin/env bash
set -euo pipefail

repo="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
node_path="$(command -v node || true)"
if [[ -z "$node_path" && -x /usr/local/bin/node ]]; then
  node_path=/usr/local/bin/node
fi

if [[ -z "$node_path" ]]; then
  release="$repo/tools/bootstrap/node-release.txt"
  read -r version < "$release"
  platform="$(uname -s)"
  case "$platform" in
    Darwin) asset="node-v$version.pkg" ;;
    Linux)
      case "$(uname -m)" in
        x86_64) arch=x64 ;;
        aarch64|arm64) arch=arm64 ;;
        *) echo "Node.js bootstrap does not support this Linux architecture." >&2; exit 1 ;;
      esac
      asset="node-v$version-linux-$arch.tar.gz"
      ;;
    *) echo "Use setup.cmd on Windows. Node.js bootstrap does not support $platform." >&2; exit 1 ;;
  esac

  expected="$(awk -v asset="$asset" '$2 == asset { print $1 }' "$release")"
  [[ -n "$expected" ]] || { echo "Missing pinned SHA-256 for $asset." >&2; exit 1; }
  temp="$(mktemp -d)"
  trap 'rm -f -- "$temp/$asset" "$temp/node-error"; rmdir -- "$temp"' EXIT
  echo "Installing Node.js $version in /usr/local. This may require sudo."
  curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' "https://nodejs.org/dist/v$version/$asset" --output "$temp/$asset"
  if [[ "$platform" == Darwin ]]; then
    actual="$(shasum -a 256 "$temp/$asset" | awk '{print $1}')"
  else
    actual="$(sha256sum "$temp/$asset" | awk '{print $1}')"
  fi
  [[ "$actual" == "$expected" ]] || { echo "SHA-256 mismatch for $asset." >&2; exit 1; }

  as_admin() {
    if [[ "$(id -u)" == 0 ]]; then "$@"; else sudo "$@"; fi
  }
  if [[ "$platform" == Darwin ]]; then
    as_admin installer -pkg "$temp/$asset" -target /
  else
    prefix="/usr/local/lib/${asset%.tar.gz}"
    as_admin mkdir -p "$prefix" /usr/local/bin
    as_admin tar -xzf "$temp/$asset" --strip-components=1 -C "$prefix"
    if ! "$prefix/bin/node" --version >/dev/null 2>"$temp/node-error"; then
      node_error="$(cat "$temp/node-error")"
      rm -f -- "$temp/node-error"
      if [[ "$node_error" != *libatomic.so.1* ]]; then
        printf 'The official Node.js binary could not start. %s\n' "$node_error" >&2
        exit 1
      fi
      echo "Installing the libatomic runtime needed by Node.js."
      if command -v apt-get >/dev/null; then
        as_admin apt-get install -y libatomic1
      elif command -v dnf >/dev/null; then
        as_admin dnf install -y libatomic
      elif command -v zypper >/dev/null; then
        as_admin zypper --non-interactive install libatomic1
      else
        echo "Install your distribution's package providing libatomic.so.1, then rerun setup." >&2
        exit 1
      fi
      "$prefix/bin/node" --version >/dev/null
    else
      rm -f -- "$temp/node-error"
    fi
    for tool in node npm npx; do
      destination="/usr/local/bin/$tool"
      if [[ ! -e "$destination" && ! -L "$destination" ]]; then
        as_admin ln -s "$prefix/bin/$tool" "$destination"
      fi
    done
  fi
  node_path=/usr/local/bin/node
  rm -f -- "$temp/$asset"
  rmdir -- "$temp"
  trap - EXIT
fi

if ! "$node_path" -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||major===22&&minor>=18?0:1)"; then
  echo "Setup requires a working Node.js 22.18 or later. On Linux, the official binary may require the distribution's libatomic package." >&2
  exit 1
fi
exec "$node_path" "$repo/tools/setup.mts" "$@"
