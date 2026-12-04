import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, sep } from "node:path";
import { editorialRevisionIssues } from "../src/lib/expeditions/editorial";
import {
  catalogDependencyIssues,
  releaseContentIssues,
} from "../src/lib/expeditions/content-validation";
import {
  expeditionSchema,
  MAX_PACK_BYTES,
  type Expedition,
} from "../src/lib/expeditions/contracts";

const release = process.argv.includes("--release");
const catalog = process.argv.includes("--catalog");
const files = process.argv
  .slice(2)
  .filter((arg) => !["--release", "--catalog"].includes(arg));
if (!files.length && !catalog) {
  console.error(
    "Usage: pnpm expeditions:validate [--release] [--catalog] [pack.json ...]",
  );
  process.exitCode = 1;
}
const seen = new Set<string>();
const inputs: { name: string; load: () => Promise<unknown> }[] = files.map(
  (file) => ({
    name: file,
    load: async () => {
      const info = await stat(file);
      if (!info.isFile() || info.size > MAX_PACK_BYTES)
        throw new Error("Pack must be a JSON file below 256 KB");
      return JSON.parse(await readFile(file, "utf8"));
    },
  }),
);
if (catalog) {
  const { EXPEDITION_CATALOG } = await import("../src/lib/expeditions/catalog");
  inputs.push(
    ...EXPEDITION_CATALOG.map((entry) => ({
      name: entry.id,
      load: entry.load,
    })),
  );
}
const valid: Expedition[] = [];
for (const { name: file, load } of inputs) {
  try {
    const raw = await load();
    const encoded = typeof raw === "string" ? raw : JSON.stringify(raw);
    if (
      typeof encoded !== "string" ||
      new TextEncoder().encode(encoded).length > MAX_PACK_BYTES
    )
      throw new Error("Pack size exceeded");
    const result = expeditionSchema.safeParse(JSON.parse(encoded));
    if (!result.success) {
      console.error(`${file}: invalid expedition`);
      for (const issue of result.error.issues)
        console.error(`  ${issue.path.join(".")}: ${issue.code}`);
      process.exitCode = 1;
      continue;
    }
    const pack = result.data;
    if (seen.has(pack.id)) throw new Error("Duplicate pack ID");
    seen.add(pack.id);
    if (release) {
      const issues = [
        ...releaseContentIssues(pack),
        ...(await editorialRevisionIssues(pack)),
      ];
      if (issues.length) {
        for (const issue of issues) console.error(`${pack.id}: ${issue}`);
        process.exitCode = 1;
        continue;
      }
      if (!(await stat(resolve(pack.review.evidence!))).isFile())
        throw new Error("Editorial evidence file is missing");
    }
    for (const asset of pack.offlineAssets) {
      const publicRoot = resolve("public");
      const assetPath = resolve(publicRoot, `.${asset.path}`);
      if (!assetPath.startsWith(publicRoot + sep))
        throw new Error("Unsafe asset path");
      const info = await stat(assetPath);
      if (!info.isFile() || info.size !== asset.bytes)
        throw new Error("Asset size mismatch");
      const bytes = await readFile(assetPath);
      if (createHash("sha256").update(bytes).digest("hex") !== asset.sha256)
        throw new Error("Asset checksum mismatch");
    }
    valid.push(pack);
    console.log(
      `${pack.id}@${pack.contentVersion}: valid (${pack.review.status})`,
    );
  } catch {
    console.error(
      `${file}: could not validate pack (check JSON, size, identity, and review status)`,
    );
    process.exitCode = 1;
  }
}
for (const issue of catalogDependencyIssues(valid)) {
  console.error(issue);
  process.exitCode = 1;
}
