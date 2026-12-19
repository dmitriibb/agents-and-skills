import { createHash, randomUUID } from "node:crypto";
import { closeSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve, win32 } from "node:path";
import { apps, type App, type Item } from "./catalog.mts";

type Managed = { app: App; root: string; path: string; hash: string };
export type State = { version: 1; checkout: string; apps: App[]; items: string[]; seen: string[]; managed: Managed[] };
export type Selection = { apps: App[]; items: string[] };
export type Roots = Record<App, string>;
type Desired = Managed & { bytes: Buffer };

function hash(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function destination(file: Managed): string {
  if (!isAbsolute(file.root) || file.path.split("/").some(part => !part || part === "." || part === ".." || /[\\:]/.test(part) || win32.isAbsolute(part))) {
    throw new Error(`Invalid managed destination: ${file.path}`);
  }
  return join(file.root, file.path);
}

function fileKey(file: Managed): string {
  const path = destination(file);
  return process.platform === "win32" ? path.toLowerCase() : path;
}

function readRegular(path: string): Buffer | undefined {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return;
  if (!stat.isFile()) throw new Error(`Expected a regular file at ${path}`);
  return readFileSync(path);
}

export function readState(pointer: string): State | undefined {
  const content = readRegular(pointer);
  if (!content) return;
  const state = JSON.parse(content.toString()) as State;
  if (state.version !== 1 || !Array.isArray(state.apps) || !Array.isArray(state.items) ||
      !Array.isArray(state.seen) || !Array.isArray(state.managed) || !state.apps.every(app => apps.includes(app))) {
    throw new Error(`Invalid setup state at ${pointer}`);
  }
  return state;
}

function writeAtomic(path: string, bytes: Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, bytes, { flag: "wx" });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

function desiredFiles(item: Item, selection: Selection, roots: Roots): Desired[] {
  return item.files.filter(file => selection.apps.includes(file.app)).map(file => ({
    ...file, root: roots[file.app], hash: hash(file.bytes),
  }));
}

export function itemStatus(item: Item, selection: Selection, roots: Roots, state?: State): string {
  const files = desiredFiles(item, selection, roots);
  if (files.length === 0) return "No selected app supports this item";
  const tracked = new Set(state?.managed.map(fileKey));
  const matches = files.map(file => {
    const current = readRegular(destination(file));
    return { exists: Boolean(current), ready: current?.equals(file.bytes), managed: tracked.has(fileKey(file)) };
  });
  if (matches.every(file => file.ready && file.managed)) return "Installed";
  if (matches.every(file => file.ready)) return "Existing copies";
  if (matches.some(file => file.managed)) return "Update or repair available";
  if (matches.some(file => file.exists)) return "Existing copies or local differences";
  return state?.seen.includes(item.id) ? "Not installed" : "New";
}

export function applySelection(directory: string, checkout: string, catalog: Item[], selection: Selection, roots: Roots): void {
  mkdirSync(directory, { recursive: true });
  const pointer = join(directory, "state.json");
  const lock = join(directory, "apply.lock");
  const handle = openSync(lock, "wx");
  try {
    const previous = readState(pointer);
    const desired = new Map<string, Desired>();
    for (const item of catalog.filter(item => selection.items.includes(item.id))) {
      for (const file of desiredFiles(item, selection, roots)) {
        const key = fileKey(file);
        if (desired.has(key)) throw new Error(`Multiple selected items install ${destination(file)}`);
        desired.set(key, file);
      }
    }
    const planned = [...desired.values()].map(file => ({
      file, current: readRegular(destination(file)), next: file.bytes,
    }));
    const removals = (previous?.managed ?? []).filter(file => !desired.has(fileKey(file))).map(file => ({
      file, current: readRegular(destination(file)), next: undefined,
    }));
    const backupRoot = join(directory, "backups", randomUUID());
    for (const { file, current, next } of [...planned, ...removals]) {
      if (!current || (next ? current.equals(next) : hash(current) === file.hash)) continue;
      const backup = join(backupRoot, randomUUID(), file.app, file.path);
      mkdirSync(dirname(backup), { recursive: true });
      writeFileSync(backup, current, { flag: "wx" });
      console.log(`Backed up ${destination(file)} to ${backup}`);
    }

    const managed = [...desired.values()].map(({ bytes: _bytes, ...file }) => file);
    const state: State = {
      version: 1, checkout: resolve(checkout), ...selection, seen: catalog.map(item => item.id), managed,
    };
    const save = (value: State) => writeAtomic(pointer, Buffer.from(JSON.stringify(value, null, 2) + "\n"));
    // Keep ownership of planned writes and unfinished removals if an operation is interrupted.
    save({ ...state, managed: [...managed, ...removals.map(change => change.file)] });
    let changed = 0;
    for (const { file, current, next } of planned) {
      if (current?.equals(next)) continue;
      writeAtomic(destination(file), next);
      changed++;
    }
    for (const { file, current } of removals) {
      if (!current) continue;
      rmSync(destination(file));
      changed++;
    }
    save(state);
    console.log(`Applied selection. ${changed} file(s) changed, ${managed.length} managed.`);
  } finally {
    closeSync(handle);
    rmSync(lock);
  }
}
