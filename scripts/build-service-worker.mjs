import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function list(directory, prefix) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map(async (entry) => {
        const url = `${prefix}/${entry.name}`;
        if (entry.isDirectory()) return list(join(directory, entry.name), url);
        return /\.(js|css|woff2?|wasm)$/.test(entry.name) ? [url] : [];
      }),
    )
  ).flat();
}

const release = (await readFile(".next/BUILD_ID", "utf8")).trim();
const assets = [
  "/data/world-50m.topo.json",
  "/textures/earth2048.jpg",
  "/textures/earth-mobile.webp",
  "/textures/earthbump1k.jpg",
];
const core = [
  "/offline-workspace",
  "/offline",
  "/manifest.webmanifest",
  ...(await readdir("public/flags"))
    .filter((name) => /^[a-z]{2}\.svg$/.test(name))
    .sort()
    .map((name) => `/flags/${name}`),
  ...(await list(".next/static", "/_next/static")),
];
const template = await readFile("src/lib/offline/service-worker.js", "utf8");
await writeFile(
  "public/sw.js",
  template.replace(
    "/* BUILD_CONFIG */",
    `const CONFIG = ${JSON.stringify({ release, core, assets })};`,
  ),
);
console.log(
  `Offline worker: ${core.length} build files and ${assets.length} map assets (${release}).`,
);
