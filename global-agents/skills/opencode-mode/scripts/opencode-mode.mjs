#!/usr/bin/env node

import process from "node:process";
import {
  ALWAYS_ON,
  getLayout,
  listGroups,
  readExcludedGroups,
  readGroupFile,
  resolveGroups,
  writeExcludedGroups,
} from "./mode-lib.mjs";

function printUsage() {
  console.log(`Usage:
  opencode-mode list                    groups and whether each is excluded
  opencode-mode status                  hidden skills and the group hiding each
  opencode-mode show <group>            skills in a group
  opencode-mode validate <group>        check a group file
  opencode-mode exclude <group>         hide the group's skills from the next launch
  opencode-mode exclude <group> off     show them again
  opencode-mode reset                   switch every group off (all skills available)`);
}

function printWarnings(resolved) {
  for (const warning of resolved.warnings) console.log(`Warning: ${warning}`);
}

function printStatus(resolved) {
  console.log(`Excluded groups: ${resolved.groups.length > 0 ? resolved.groups.join(", ") : "none"}`);
  console.log(`Hidden global skills (${resolved.hidden.length}):`);
  for (const name of resolved.hidden) console.log(`  ${name}  (${resolved.hiddenBy.get(name).join(", ")})`);
  console.log(`Available global skills (${resolved.active.length}):`);
  for (const name of resolved.active) console.log(`  ${name}`);
  printWarnings(resolved);
}

function saved(verb, resolved) {
  console.log(`[opencode-mode] ${verb} (${resolved.hidden.length} hidden, ${resolved.active.length} available global skill(s)).`);
  printWarnings(resolved);
  console.log("Restart OpenCode CLI or Desktop to apply it. The current process is unchanged.");
}

const args = process.argv.slice(2);
const command = args.shift();
const layout = getLayout();

try {
  if (!command || command === "help" || command === "--help" || command === "-h") {
    printUsage();
  } else if (command === "list") {
    const excluded = new Set(readExcludedGroups(layout));
    const groups = listGroups(layout.groupsRoot);
    console.log(groups.length ? "Groups:" : `No groups yet. Add files to ${layout.groupsRoot}`);
    for (const group of groups) console.log(`  ${group}${excluded.has(group) ? " (excluded)" : ""}`);
    for (const group of excluded) {
      if (!groups.includes(group)) console.log(`  ${group} (excluded, but its file is missing)`);
    }
  } else if (command === "status") {
    printStatus(resolveGroups(readExcludedGroups(layout), layout));
  } else if (command === "show" || command === "validate") {
    const group = args[0];
    if (!group) throw new Error(`${command} requires a group name`);
    const skills = readGroupFile(layout.groupsRoot, group);
    console.log(`Group "${group}" hides (${skills.length}):`);
    for (const skill of skills) console.log(`  ${skill}`);
    const resolved = resolveGroups([group], layout);
    printWarnings(resolved);
    if (command === "validate") {
      if (resolved.warnings.length) process.exitCode = 1;
      else console.log("Valid.");
    }
  } else if (command === "exclude") {
    const [group, action, extra] = args;
    if (!group || extra !== undefined || (action && action !== "off")) {
      throw new Error(`expected "opencode-mode exclude <group>" or "opencode-mode exclude <group> off"`);
    }
    const excluded = new Set(readExcludedGroups(layout));
    if (action === "off") {
      excluded.delete(group);
    } else {
      readGroupFile(layout.groupsRoot, group); // must exist
      excluded.add(group);
    }
    writeExcludedGroups([...excluded], layout);
    saved(`${action === "off" ? "Stopped excluding" : "Excluding"} "${group}"`, resolveGroups([...excluded], layout));
  } else if (command === "reset") {
    writeExcludedGroups([], layout);
    saved("Reset: no groups excluded", resolveGroups([], layout));
  } else {
    throw new Error(
      `unknown command "${command}". Groups now hide skills: use "opencode-mode exclude ${command}". All skills (and always ${ALWAYS_ON}) are available by default.`,
    );
  }
} catch (error) {
  console.error(`opencode-mode: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
