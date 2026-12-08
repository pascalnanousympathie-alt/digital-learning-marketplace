import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";

test("Cloudflare Pages invokes Functions only for API routes", async () => {
  const routesPath = new URL("../public/_routes.json", import.meta.url);
  const routes = JSON.parse(await readFile(routesPath, "utf8"));

  assert.deepEqual(routes, {
    version: 1,
    include: ["/api/*"],
    exclude: []
  });

  async function collectFiles(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) files.push(...await collectFiles(path));
      else if (entry.isFile() && entry.name.endsWith(".js")) files.push(path);
    }
    return files;
  }

  const root = new URL("../functions/", import.meta.url);
  const functionFiles = await collectFiles(root.pathname);
  const routeHandlers = functionFiles.filter(path => !relative(root.pathname, path).startsWith("_shared/"));

  assert.ok(routeHandlers.length > 0, "at least one Pages Function route must exist");
  for (const path of routeHandlers) {
    assert.ok(
      relative(root.pathname, path).startsWith("api/"),
      `Pages Function route outside /api/: ${relative(root.pathname, path)}`
    );
  }
});
