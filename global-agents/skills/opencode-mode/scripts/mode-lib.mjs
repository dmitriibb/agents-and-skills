import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Every global skill is available by default. A group file (modes/<group>.txt)
// lists skills to hide while that group is switched on.

const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ALWAYS_ON = "opencode-mode";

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
    groupsRoot: path.join(managerRoot, "modes"),
    stateRoot,
    excludedGroupsFile: path.join(stateRoot, "excluded-groups.txt"),
  };
}

function readNameLines(content, source, what) {
  const names = content
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));

  for (const name of names) {
    if (!NAME_PATTERN.test(name)) throw new Error(`Invalid ${what} name "${name}" in ${source}`);
  }
  return [...new Set(names)].sort();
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

export function listGroups(groupsRoot) {
  if (!fs.existsSync(groupsRoot)) return [];

  return fs
    .readdirSync(groupsRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".txt"))
    .map((entry) => entry.name.slice(0, -4))
    .sort();
}

export function readGroupFile(groupsRoot, group) {
  if (!NAME_PATTERN.test(group)) throw new Error(`Invalid group name: ${group}`);

  const file = path.join(groupsRoot, `${group}.txt`);
  if (!fs.existsSync(file)) {
    const known = listGroups(groupsRoot);
    throw new Error(`Unknown group: ${group}. Known groups: ${known.length ? known.join(", ") : "none"}`);
  }
  return readNameLines(fs.readFileSync(file, "utf8"), file, "skill");
}

export function readExcludedGroups(layout = getLayout()) {
  if (!fs.existsSync(layout.excludedGroupsFile)) return [];
  return readNameLines(
    fs.readFileSync(layout.excludedGroupsFile, "utf8"),
    layout.excludedGroupsFile,
    "group",
  );
}

export function writeExcludedGroups(groups, layout = getLayout()) {
  const normalized = [...new Set(groups)].sort();
  fs.mkdirSync(layout.stateRoot, { recursive: true });
  fs.writeFileSync(
    layout.excludedGroupsFile,
    normalized.length > 0 ? `${normalized.join("\n")}\n` : "",
    "utf8",
  );
}

// Returns which installed global skills are hidden, by which groups, plus warnings
// for names that cannot be applied. A group that no longer exists is skipped with a warning,
// so a deleted or renamed file never blocks startup.
export function resolveGroups(groups, layout = getLayout()) {
  const allSkills = listGlobalSkills(layout.skillRoot);
  const installed = new Set(allSkills);
  const excludedGroups = [...new Set(groups)].sort();
  const hiddenBy = new Map();
  const warnings = [];

  for (const group of excludedGroups) {
    let skills;
    try {
      skills = readGroupFile(layout.groupsRoot, group);
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : String(error));
      continue;
    }
    for (const skill of skills) {
      if (skill === ALWAYS_ON) {
        warnings.push(`Group "${group}" lists ${ALWAYS_ON}, which is never hidden.`);
      } else if (!installed.has(skill)) {
        warnings.push(`Group "${group}" lists "${skill}", which is not an installed global skill.`);
      } else {
        hiddenBy.set(skill, [...(hiddenBy.get(skill) || []), group]);
      }
    }
  }

  const hidden = [...hiddenBy.keys()].sort();
  const active = allSkills.filter((name) => !hiddenBy.has(name));
  return { groups: excludedGroups, active, hidden, hiddenBy, allSkills, warnings };
}
