import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function getHomeDirectory() {
  return process.env.OPENCODE_MODE_HOME
    ? path.resolve(process.env.OPENCODE_MODE_HOME)
    : os.homedir();
}

export function getLayout() {
  const home = getHomeDirectory();
  const configRoot = path.join(process.env.XDG_CONFIG_HOME || path.join(home, ".config"), "opencode");
  const nativeSkills = path.join(configRoot, "skills");
  const skillRoot = fs.existsSync(path.join(nativeSkills, "opencode-mode", "SKILL.md"))
    ? nativeSkills
    : path.join(home, ".agents", "skills");
  const managerRoot = path.join(skillRoot, "opencode-mode");
  const stateRoot = path.join(configRoot, "opencode-mode");

  return {
    home,
    skillRoot,
    managerRoot,
    modesRoot: path.join(managerRoot, "modes"),
    stateRoot,
    enabledModesFile: path.join(stateRoot, "enabled-modes.txt"),
    legacyActiveModeFile: path.join(stateRoot, "active-mode.txt"),
  };
}

export function listGlobalSkills(skillRoot) {
  if (!fs.existsSync(skillRoot)) return [];

  return fs
    .readdirSync(skillRoot, { withFileTypes: true })
    .filter((entry) => {
      const candidate = path.join(skillRoot, entry.name);
      try {
        return (
          (entry.isDirectory() || fs.statSync(candidate).isDirectory()) &&
          fs.existsSync(path.join(candidate, "SKILL.md"))
        );
      } catch {
        return false;
      }
    })
    .map((entry) => entry.name)
    .sort();
}

export function listModes(modesRoot) {
  if (!fs.existsSync(modesRoot)) return [];

  return fs
    .readdirSync(modesRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".txt"))
    .map((entry) => entry.name.slice(0, -4))
    .sort();
}

export function readModeFile(modesRoot, mode) {
  if (!SKILL_NAME_PATTERN.test(mode)) {
    throw new Error(`Invalid mode name: ${mode}`);
  }

  const file = path.join(modesRoot, `${mode}.txt`);
  if (!fs.existsSync(file)) {
    throw new Error(`Unknown mode: ${mode}`);
  }

  const skills = fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));

  for (const skill of skills) {
    if (!SKILL_NAME_PATTERN.test(skill)) {
      throw new Error(`Invalid skill name "${skill}" in ${file}`);
    }
  }

  return skills;
}

function parseModeLines(content, source) {
  const modes = content
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));

  for (const mode of modes) {
    if (!SKILL_NAME_PATTERN.test(mode)) {
      throw new Error(`Invalid mode name "${mode}" in ${source}`);
    }
  }

  return [...new Set(modes.filter((mode) => mode !== "default"))].sort();
}

export function readEnabledModes(layout = getLayout()) {
  if (fs.existsSync(layout.enabledModesFile)) {
    return parseModeLines(
      fs.readFileSync(layout.enabledModesFile, "utf8"),
      layout.enabledModesFile,
    );
  }

  // Migrate the previous single-mode state format without rewriting it.
  if (fs.existsSync(layout.legacyActiveModeFile)) {
    const legacy = parseModeLines(
      fs.readFileSync(layout.legacyActiveModeFile, "utf8"),
      layout.legacyActiveModeFile,
    );
    return legacy.slice(0, 1);
  }

  return [];
}

export function writeEnabledModes(modes, layout = getLayout()) {
  const normalized = parseModeLines(`${modes.join("\n")}\n`, "enabled modes");
  fs.mkdirSync(layout.stateRoot, { recursive: true });
  fs.writeFileSync(
    layout.enabledModesFile,
    normalized.length > 0 ? `${normalized.join("\n")}\n` : "",
    "utf8",
  );
}

export function resolveModes(modes, layout = getLayout()) {
  const allSkills = listGlobalSkills(layout.skillRoot);
  const allSkillSet = new Set(allSkills);
  const enabledModes = [...new Set(modes.filter((mode) => mode !== "default"))].sort();

  const requested = new Set([
    "opencode-mode",
    ...readModeFile(layout.modesRoot, "default"),
  ]);

  for (const mode of enabledModes) {
    for (const skill of readModeFile(layout.modesRoot, mode)) requested.add(skill);
  }

  const missing = [...requested].filter((name) => !allSkillSet.has(name)).sort();
  if (missing.length > 0) {
    throw new Error(
      `Enabled mode files reference missing global skill(s): ${missing.join(", ")}`,
    );
  }

  const active = [...requested].sort();
  const inactive = allSkills.filter((name) => !requested.has(name));
  return { modes: enabledModes, active, inactive, allSkills };
}

export function resolveMode(mode, layout = getLayout()) {
  const resolved = resolveModes(mode === "default" ? [] : [mode], layout);
  return { ...resolved, mode };
}
