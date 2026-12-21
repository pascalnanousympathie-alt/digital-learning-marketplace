import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const read = path => readFile(new URL("../"+path, import.meta.url), "utf8");
const config = JSON.parse(await read(".devcontainer/devcontainer.json"));
const dockerfile = await read(".devcontainer/Dockerfile");
const preflight = await read(".devcontainer/preflight.sh");

test("Codespaces uses explicit Node 24 Debian development image and non-root user", () => {
  assert.deepEqual(config.build, {dockerfile:"Dockerfile",context:"."});
  assert.equal(config.remoteUser,"node");
  assert.match(dockerfile,/^FROM mcr\.microsoft\.com\/devcontainers\/javascript-node:24-bookworm$/m);
  const users = dockerfile.split(/\r?\n/).filter(line => /^USER\s/.test(line));
  assert.deepEqual(users,["USER root","USER node"]);
  assert.match(dockerfile,/apt-get install -y --no-install-recommends python3 sqlite3 openssh-server/);
});

test("only intended development ports are forwarded", () => {
  assert.deepEqual(config.forwardPorts,[4173,8788]);
  assert.deepEqual(Object.keys(config.portsAttributes),["4173","8788"]);
  assert.equal(config.otherPortsAttributes.onAutoForward,"ignore");
});

test("devcontainer grants no extra repositories, secret mounts, privileged mode or startup services", () => {
  assert.deepEqual(Object.keys(config).sort(),["name","build","remoteUser","forwardPorts","portsAttributes","otherPortsAttributes","postCreateCommand"].sort());
  assert.equal(config.postCreateCommand,"bash .devcontainer/preflight.sh");
  assert.doesNotMatch(dockerfile,/^(ADD|COPY)\s|--privileged|--mount=type=secret|curl\s|wget\s/m);
  assert.doesNotMatch(preflight,/\b(curl|wget|wrangler|gh|clamscan|freshclam|npm install|npm run dev|sudo)\b/);
});

test("runtime validation checks non-root Linux, Node 24 and in-memory SQLite", () => {
  assert.match(preflight,/test "\$\(id -u\)" != 0/);
  assert.match(preflight,/process\.platform !== "linux"/);
  assert.match(preflight,/process\.versions\.node\.split\("\."\)\[0\] !== "24"/);
  assert.match(preflight,/sqlite3\.connect\(":memory:"\)/);
});

test("GitHub Codespaces SSH server is installed and checked without a startup daemon", () => {
  assert.match(dockerfile,/apt-get install[^\n]*\bopenssh-server\b/);
  assert.match(preflight,/^test -x \/usr\/sbin\/sshd$/m);
  assert.doesNotMatch(preflight,/^(?:\s*)(?:service|systemctl|\/usr\/sbin\/sshd|sshd)\s/m);
});
