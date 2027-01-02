import { useEffect, useMemo, useRef, useState } from "react";
import { createModPackage, createModpack, readModPackage, readModpack, type InstalledMod, type ModManifest } from "./modding/packages";

const DB_NAME = "chessing-workshop";
const STORE = "installed-mods";
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "manifest.id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function saveMod(mod: InstalledMod) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).put(mod);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  }); db.close();
}
async function removeMod(id: string) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  }); db.close();
}
async function loadMods(): Promise<InstalledMod[]> {
  const db = await openDatabase();
  const values = await new Promise<InstalledMod[]>((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as InstalledMod[]);
    request.onerror = () => reject(request.error);
  }); db.close(); return values;
}
function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click(); URL.revokeObjectURL(url);
}
const starterSource = `// Chessing DawgScript mod template
// This source is packaged and validated by Workshop.
// Runtime execution becomes available when the DawgScript VM is connected.

fun onGameStart(event)
    // Read game state through the approved Chessing API.
end
`;

export default function WorkshopPage() {
  const [mods, setMods] = useState<InstalledMod[]>([]);
  const [tab, setTab] = useState<"installed" | "create" | "developer" | "api">("installed");
  const [name, setName] = useState("My first mod");
  const [id, setId] = useState("my-first-mod");
  const [author, setAuthor] = useState("Chessing developer");
  const [description, setDescription] = useState("A Chessing DawgScript mod.");
  const [type, setType] = useState<"gameplay" | "extension">("extension");
  const [source, setSource] = useState(starterSource);
  const [status, setStatus] = useState("Loading your local Workshop library…");
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const installedIds = useMemo(() => new Set(mods.map(mod => mod.manifest.id)), [mods]);

  async function refresh() {
    try { setMods(await loadMods()); setStatus("Your Workshop library is stored in this browser."); }
    catch { setStatus("IndexedDB is unavailable. Try a modern browser with site storage enabled."); }
  }
  useEffect(() => { void refresh(); }, []);

  async function installFile(file: File) {
    setBusy(true); setStatus("Checking package…");
    try {
      if (file.name.toLowerCase().endsWith(".cmp")) {
        const pack = await readModpack(await file.arrayBuffer());
        for (const mod of pack.mods) await saveMod(mod);
        setStatus(`Installed ${pack.mods.length} mods from ${pack.manifest.name}.`);
      } else {
        const mod = await readModPackage(await file.arrayBuffer());
        await saveMod(mod);
        setStatus(`Installed ${mod.manifest.name} ${mod.manifest.version}.`);
      }
      await refresh();
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not install this package."); }
    finally { setBusy(false); }
  }
  async function buildMod() {
    setBusy(true);
    try {
      const manifest: ModManifest = { id, name, version: "1.0.0", description, author, type, entry: "src/main.ds", apiVersion: "0.3" };
      const blob = await createModPackage(manifest, source);
      download(blob, `${id}.cm`);
      setStatus("Created a valid .cm ZIP package. Import it to install it locally.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not create package."); }
    finally { setBusy(false); }
  }
  async function exportPack() {
    setBusy(true);
    try { const blob = await createModpack(mods, "My Chessing Modpack", "my-chessing-modpack"); download(blob, "my-chessing-modpack.cmp"); setStatus("Exported a portable .cmp modpack."); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Could not export modpack."); }
    finally { setBusy(false); }
  }

  return <section className="workshop-page">
    <div className="workshop-heading"><div><span className="eyebrow">CHESSING / WORKSHOP</span><h1>Make chess your own.</h1><p>Install mods, build modpacks and create DawgScript packages.</p></div><button className="workshop-primary" onClick={() => importRef.current?.click()} disabled={busy}>＋ Import .cm / .cmp</button><input ref={importRef} hidden type="file" accept=".cm,.cmp,application/zip" onChange={event => { const file = event.target.files?.[0]; if (file) void installFile(file); event.currentTarget.value = ""; }} /></div>
    <div className="workshop-tabs">{(["installed","create","developer","api"] as const).map(item => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{({installed:"My mods",create:"Create mod",developer:"Dev tools",api:"Extension API"} as const)[item]}</button>)}</div>
    <div className="workshop-status" role="status"><span className="status-dot" />{status}</div>
    {tab === "installed" && <div className="workshop-content">
      <div className="workshop-section-title"><div><h2>Installed mods</h2><p>{mods.length} package{mods.length === 1 ? "" : "s"} in this browser</p></div><button className="workshop-secondary" onClick={() => void exportPack()} disabled={!mods.length || busy}>Export .cmp modpack</button></div>
      {mods.length === 0 ? <div className="workshop-empty"><div>♞</div><h3>Your Workshop is waiting.</h3><p>Import a .cm mod or .cmp modpack, or create your first package.</p><button className="workshop-primary" onClick={() => setTab("create")}>Create your first mod</button></div> : <div className="workshop-mod-grid">{mods.map(mod => <article className="workshop-mod-card" key={mod.manifest.id}><div className="workshop-mod-icon">{mod.manifest.type === "gameplay" ? "♟" : "⌘"}</div><div className="workshop-mod-info"><h3>{mod.manifest.name}</h3><p>{mod.manifest.description}</p><small>{mod.manifest.id} · v{mod.manifest.version} · {mod.manifest.type}</small></div><button className="workshop-remove" onClick={async () => { await removeMod(mod.manifest.id); await refresh(); setStatus(`Removed ${mod.manifest.name}.`); }}>Remove</button></article>)}</div>}
      <p className="workshop-note">Installed packages are saved in this browser using IndexedDB. They are not synced to your account or other devices yet.</p>
    </div>}
    {tab === "create" && <div className="workshop-content workshop-create">
      <div className="workshop-form"><h2>New DawgScript mod</h2><label>Mod name<input value={name} onChange={e => setName(e.target.value)} maxLength={80} /></label><label>Package ID<input value={id} onChange={e => setId(e.target.value)} maxLength={64} /></label><label>Author<input value={author} onChange={e => setAuthor(e.target.value)} maxLength={80} /></label><label>Description<input value={description} onChange={e => setDescription(e.target.value)} maxLength={500} /></label><label>Mod type<select value={type} onChange={e => setType(e.target.value as "gameplay" | "extension")}><option value="extension">Extension</option><option value="gameplay">Gameplay mod</option></select></label><button className="workshop-primary" onClick={() => void buildMod()} disabled={busy || !name.trim() || !id.trim() || !author.trim() || !description.trim()}>Build .cm package</button></div>
      <div className="workshop-editor"><div className="editor-top"><strong>src/main.ds</strong><span>DawgScript · API 0.3</span></div><textarea spellCheck={false} value={source} onChange={e => setSource(e.target.value)} aria-label="DawgScript source editor" /><small>Source is packaged as text. It is not executed by the browser.</small></div>
    </div>}
    {tab === "developer" && <div className="workshop-content workshop-dev-grid"><article className="workshop-dev-card"><span>01 / PACKAGE</span><h3>Package builder</h3><p>Generate a .cm archive with a root meta.json and one or more .ds files.</p><button onClick={() => setTab("create")}>Open builder</button></article><article className="workshop-dev-card"><span>02 / VALIDATION</span><h3>Manifest validator</h3><p>Checks package IDs, semantic versions, entry scripts, supported API version and safe archive paths during import.</p><button onClick={() => importRef.current?.click()}>Validate a package</button></article><article className="workshop-dev-card"><span>03 / MODPACKS</span><h3>Portable modpacks</h3><p>Bundle installed .cm packages under mods/ and a settings/settings.json file into one .cmp archive.</p><button disabled={!mods.length} onClick={() => void exportPack()}>Build .cmp</button></article><article className="workshop-dev-card"><span>04 / DEBUG</span><h3>Script diagnostics</h3><p>Package errors and manifest validation messages are shown here. DawgScript compiler diagnostics need the language runtime.</p><button onClick={() => setTab("api")}>View API contract</button></article></div>}
    {tab === "api" && <div className="workshop-content workshop-api"><div><span className="eyebrow">API VERSION 0.3</span><h2>Small permissions. Clear boundaries.</h2><p>Extensions receive a capability-limited context. The API contract is defined in <code>src/modding/api.ts</code>.</p></div><div className="api-permissions"><h3>Available permission identifiers</h3>{["read:board","read:clock","ui:panel","ui:notification"].map(permission => <div key={permission}><code>{permission}</code><span>Must be explicitly granted by the player</span></div>)}</div><div className="api-events"><h3>Game events</h3>{["game.start","move.before","move.after","game.end"].map(event => <div key={event}><code>{event}</code><span>Read-only event data</span></div>)}</div><div className="workshop-warning"><strong>Runtime status: not connected yet.</strong><p>The API contract and package pipeline are in place, but Chessing does not execute .ds scripts yet. The DawgScript VM/compiler must be integrated before mods can affect live games. Scripts are never run as JavaScript or with eval.</p></div></div>}
  </section>;
}
