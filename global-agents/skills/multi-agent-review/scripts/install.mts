import { randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { renderFiles } from "./profiles.mts";

const skillName = "multi-agent-review";

function replaceFile(destination: string, content: string): void {
  mkdirSync(dirname(destination), { recursive: true });
  const temporaryPath = `${destination}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporaryPath, content, { flag: "wx" });
    renameSync(temporaryPath, destination);
  } finally {
    rmSync(temporaryPath, { force: true });
  }
}

function install(userDirectory: string, environment: NodeJS.ProcessEnv, checkOnly: boolean): void {
  const files = renderFiles(userDirectory, environment).map(file => {
    const destination = resolve(file.root, file.relativePath);
    const existingFile = lstatSync(destination, { throwIfNoEntry: false });
    if (existingFile && !existingFile.isFile()) {
      throw new Error(`Expected a regular file at ${destination}`);
    }

    const previous = existingFile ? readFileSync(destination) : undefined;
    return { ...file, destination, previous, unchanged: previous?.equals(Buffer.from(file.content)) };
  });

  const backupDirectory = join(userDirectory, ".agents", skillName, "backups", randomUUID());
  if (!checkOnly) {
    for (const file of files) {
      if (!file.previous || file.unchanged) continue;
      const backup = join(backupDirectory, file.app, file.relativePath);
      mkdirSync(dirname(backup), { recursive: true });
      writeFileSync(backup, file.previous, { flag: "wx" });
      console.log(`Backed up ${file.destination} to ${backup}`);
    }
  }

  for (const file of files) {
    if (file.unchanged) {
      console.log(`Current ${file.destination}`);
    } else if (checkOnly) {
      console.log(`${file.previous ? "Would back up and update" : "Would install"} ${file.destination}`);
    } else {
      replaceFile(file.destination, file.content);
      console.log(`Installed ${file.destination}`);
    }
  }
}

try {
  const { values } = parseArgs({
    options: { check: { type: "boolean" }, "target-home": { type: "string" }, help: { type: "boolean" } },
  });
  if (values.help) {
    console.log("Usage: node global-agents/skills/multi-agent-review/scripts/install.mts [--check] [--target-home DIRECTORY]");
  } else {
    const targetHome = values["target-home"];
    install(targetHome ? resolve(targetHome) : homedir(), targetHome ? {} : process.env, values.check ?? false);
  }
} catch (error) {
  console.error(`Multi-Agent Review installation failed. ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
