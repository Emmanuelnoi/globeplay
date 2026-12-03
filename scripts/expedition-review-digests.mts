import { EXPEDITION_CATALOG } from "../src/lib/expeditions/catalog";
import { expeditionSchema } from "../src/lib/expeditions/contracts";
import { editorialDigest } from "../src/lib/expeditions/editorial";

// Read-only authoring aid. Computing a digest neither reviews nor approves content.
for (const entry of EXPEDITION_CATALOG) {
  const pack = expeditionSchema.parse(await entry.load());
  console.log(
    JSON.stringify({
      id: pack.id,
      contentVersion: pack.contentVersion,
      candidateDigest: await editorialDigest(pack),
    }),
  );
}
