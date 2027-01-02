import { describe, expect, it } from "vitest";
import { createZip, readZip, readZipRaw } from "./archive";
import { createModPackage, createModpack, readModPackage, readModpack, validateMod, type InstalledMod, type ModManifest } from "./packages";

const manifest: ModManifest = {
  id: "sample-extension",
  name: "Sample Extension",
  version: "1.0.0",
  description: "A test extension.",
  author: "Chessing",
  type: "extension",
  entry: "src/main.ds",
  apiVersion: "0.3",
};

describe("Workshop package formats", () => {
  it("writes and reads a ZIP archive", async () => {
    const blob = await createZip({ "meta.json": "{}", "src/main.ds": "fun main()\nend" });
    const files = await readZip(await blob.arrayBuffer());
    expect(files["meta.json"]).toBe("{}");
    expect(files["src/main.ds"]).toContain("fun main");
  });

  it("validates and round-trips a .cm package", async () => {
    const blob = await createModPackage(manifest, "fun main()\nend");
    const mod = await readModPackage(await blob.arrayBuffer());
    expect(mod.manifest.id).toBe(manifest.id);
    expect(mod.files["src/main.ds"]).toContain("fun main");
  });

  it("rejects unsafe IDs and missing entry scripts", () => {
    expect(() => validateMod({ "meta.json": JSON.stringify({ ...manifest, id: "../escape" }), "src/main.ds": "" })).toThrow();
    expect(() => validateMod({ "meta.json": JSON.stringify({ ...manifest, entry: "missing.ds" }), "src/main.ds": "" })).toThrow();
  });

  it("stores actual nested .cm ZIP files in a .cmp modpack", async () => {
    const blob = await createModPackage(manifest, "fun main()\nend");
    const installed: InstalledMod = await readModPackage(await blob.arrayBuffer());
    const pack = await createModpack([installed], "Test pack", "test-pack");
    const raw = await readZipRaw(await pack.arrayBuffer());
    expect(raw["mods/sample-extension.cm"]).toBeInstanceOf(Uint8Array);
    expect(raw["settings/settings.json"]).toBeInstanceOf(Uint8Array);
    const decoded = await readModpack(await pack.arrayBuffer());
    expect(decoded.manifest.id).toBe("test-pack");
    expect(decoded.mods[0].manifest.id).toBe("sample-extension");
  });
});
