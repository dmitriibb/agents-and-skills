#!/usr/bin/env node

import process from "node:process";
import {
  getLayout,
  listModes,
  readEnabledModes,
  resolveMode,
  resolveModes,
  writeEnabledModes,
} from "./mode-lib.mjs";

function printUsage() {
  console.log(`Usage:
  opencode-mode list
  opencode-mode status
  opencode-mode show <mode>
  opencode-mode validate <mode>
  opencode-mode <mode>
  opencode-mode <mode> off`);
}

function printResolved(resolved) {
  const namedModes = resolved.modes.length > 0 ? resolved.modes.join(", ") : "none";
  console.log(`Enabled named modes: ${namedModes}`);
  console.log(`Active global skills (${resolved.active.length}):`);
  for (const name of resolved.active) console.log(`  ${name}`);
  console.log(`Disabled global skills (${resolved.inactive.length}):`);
  for (const name of resolved.inactive) console.log(`  ${name}`);
}

function fail(message) {
  console.error(`opencode-mode: ${message}`);
  process.exitCode = 1;
}

const args = process.argv.slice(2);
const command = args.shift();
const layout = getLayout();

try {
  if (!command || command === "help" || command === "--help" || command === "-h") {
    printUsage();
  } else if (command === "list") {
    const enabledModes = new Set(readEnabledModes(layout));
    console.log("Available modes:");
    for (const mode of listModes(layout.modesRoot)) {
      const state = mode === "default" ? " (always enabled)" : enabledModes.has(mode) ? " (enabled)" : "";
      console.log(`  ${mode}${state}`);
    }
  } else if (command === "status") {
    printResolved(resolveModes(readEnabledModes(layout), layout));
  } else if (command === "show" || command === "validate") {
    const mode = args[0];
    if (!mode) throw new Error(`${command} requires a mode name`);
    const resolved = resolveMode(mode, layout);
    printResolved(resolved);
    if (command === "validate") console.log("Valid.");
  } else {
    const mode = command;
    const action = args[0];
    if (args.length > 1 || (action && action !== "off")) {
      throw new Error(`expected "opencode-mode <name>" or "opencode-mode <name> off"`);
    }

    resolveMode(mode, layout);
    const enabledModes = new Set(readEnabledModes(layout));

    if (mode === "default") {
      if (action === "off") throw new Error(`default mode cannot be disabled`);
      enabledModes.clear();
    } else if (action === "off") {
      enabledModes.delete(mode);
    } else {
      enabledModes.add(mode);
    }

    const resolved = resolveModes([...enabledModes], layout);
    writeEnabledModes(resolved.modes, layout);
    const verb = mode === "default" ? "Reset to" : action === "off" ? "Disabled" : "Enabled";
    console.log(
      `[opencode-mode] ${verb} "${mode}" (${resolved.active.length} active global skill(s)).`,
    );
    console.log("Restart OpenCode CLI or Desktop to apply it. The current process is unchanged.");
  }
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
