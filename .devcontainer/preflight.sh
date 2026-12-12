#!/usr/bin/env bash
# Offline runtime checks only. No credentials, network, deployment or background process.
set -euo pipefail
test "$(id -u)" != 0
node -e 'if (process.platform !== "linux" || process.versions.node.split(".")[0] !== "24") process.exit(1); console.log("Node", process.version, process.platform)'
npm --version
git --version
python3 -c 'import sqlite3; c=sqlite3.connect(":memory:"); assert c.execute("SELECT 1").fetchone()==(1,); print("Python SQLite", sqlite3.sqlite_version)'
sqlite3 --version
# GitHub CLI manages SSH setup on demand; do not start a daemon here.
test -x /usr/sbin/sshd
printf '%s\n' 'Development runtime checks passed. No service started.'
