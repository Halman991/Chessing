import { createZip, readZip } from "./archive";

export type ModType = "gameplay" | "extension";
export type ModManifest = {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  type: ModType;
  entry: string;
  apiVersion: "0.3";
};
export type InstalledMod = { manifest: ModManifest; files: Record<string, string>; installedAt: number };
export type PackManifest = { id: string; name: string; version: string; description: string; mods: string[] };

const idPattern = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const versionPattern = /^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/;

export function validateMod(files: Record<string, string>): ModManifest {
  if (!files["meta.json"]) throw new Error("A .cm package needs a root meta.json.");
  const manifest = JSON.parse(files["meta.json"]) as Partial<ModManifest>;
  if (!manifest.id || !idPattern.test(manifest.id)) throw new Error("Mod ID must use lowercase letters, numbers, dots, underscores or hyphens.");
  if (!manifest.name?.trim() || manifest.name.length > 80) throw new Error("Mod name is required and must be 80 characters or fewer.");
  if (!manifest.version || !versionPattern.test(manifest.version)) throw new Error("Use a semantic version such as 1.0.0.");
  if (!manifest.author?.trim() || manifest.author.length > 80) throw new Error("Author is required.");
  if (manifest.type !== "gameplay" && manifest.type !== "extension") throw new Error("Mod type must be gameplay or extension.");
  if (!manifest.description || manifest.description.length > 500) throw new Error("Description is required and must be 500 characters or fewer.");
  if (manifest.apiVersion !== "0.3") throw new Error("This mod targets an unsupported Chessing API version.");
  if (!manifest.entry || !manifest.entry.endsWith(".ds") || !files[manifest.entry]) throw new Error("The entry file must point to an included .ds file.");
  const scripts = Object.keys(files).filter(path => path.endsWith(".ds"));
  if (!scripts.length) throw new Error("A .cm package must contain at least one .ds file.");
  if (Object.keys(files).some(path => path !== "meta.json" && !path.endsWith(".ds") && !path.startsWith("assets/"))) {
    throw new Error("A .cm may contain meta.json, .ds scripts and assets/ files only.");
  }
  return manifest as ModManifest;
}

export async function createModPackage(manifest: ModManifest, source: string) {
  const files = { "meta.json": JSON.stringify(manifest, null, 2), [manifest.entry]: source };
  validateMod(files);
  return createZip(files);
}

export async function readModPackage(buffer: ArrayBuffer): Promise<InstalledMod> {
  const files = await readZip(buffer);
  const manifest = validateMod(files);
  return { manifest, files, installedAt: Date.now() };
}

export async function createModpack(mods: InstalledMod[], name: string, id: string) {
  if (!mods.length) throw new Error("Add at least one installed mod to the modpack.");
  if (!idPattern.test(id)) throw new Error("Modpack ID must use lowercase letters, numbers, dots, underscores or hyphens.");
  const files: Record<string, string> = {};
  for (const mod of mods) {
    const blob = await createZip(mod.files);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    files[`mods/${mod.manifest.id}.cm.base64`] = btoa(binary);
  }
  const manifest: PackManifest = { id, name, version: "1.0.0", description: "Chessing modpack", mods: mods.map(mod => mod.manifest.id) };
  files["meta.json"] = JSON.stringify(manifest, null, 2);
  files["settings/settings.json"] = JSON.stringify({ schemaVersion: 1, note: "Portable modpack settings. Mod-specific settings are preserved here." }, null, 2);
  return createZip(files);
}

export async function readModpack(buffer: ArrayBuffer): Promise<{ manifest: PackManifest; mods: InstalledMod[] }> {
  const files = await readZip(buffer);
  if (!files["meta.json"]) throw new Error("A .cmp package needs a root meta.json.");
  const manifest = JSON.parse(files["meta.json"]) as PackManifest;
  if (!manifest.id || !idPattern.test(manifest.id) || !Array.isArray(manifest.mods)) throw new Error("Invalid modpack manifest.");
  const mods: InstalledMod[] = [];
  for (const id of manifest.mods) {
    const encoded = files[`mods/${id}.cm.base64`];
    if (!encoded) throw new Error(`Modpack is missing ${id}.cm.`);
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    const mod = await readModPackage(bytes.buffer);
    if (mod.manifest.id !== id) throw new Error("A mod filename does not match its manifest ID.");
    mods.push(mod);
  }
  return { manifest, mods };
}
