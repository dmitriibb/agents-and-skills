import { randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

type InstallFile = {
  app: string;
  root: string;
  relativePath: string;
  content: string;
};

const skillName = "multi-agent-review";
const roles = [
  { name: "critic", description: "Reviews a deliverable independently and rechecks open findings for Multi-Agent Review." },
  { name: "judge", description: "Decides unresolved findings after the third Multi-Agent Review round." },
];

function readSource(relativePath: string): string {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
}

function markdown(fields: string[], body: string): string {
  return ["---", ...fields, "---", "", body.trimEnd(), ""].join("\n");
}

function renderFiles(userDirectory: string, environment: NodeJS.ProcessEnv): InstallFile[] {
  const codex = environment.CODEX_HOME || join(userDirectory, ".codex");
  const claude = environment.CLAUDE_CONFIG_DIR || join(userDirectory, ".claude");
  const opencode = join(environment.XDG_CONFIG_HOME || join(userDirectory, ".config"), "opencode");
  const copilot = environment.COPILOT_HOME || join(userDirectory, ".copilot");
  const skill = readSource("SKILL.md");
  const frontmatter = /^---\n([\s\S]*?)\n---\n/.exec(skill);
  if (!frontmatter) throw new Error("Multi-Agent Review SKILL.md is missing its frontmatter.");

  const workflow = skill.slice(frontmatter[0].length).trimStart();
  const mainProfile = "You are the main agent in this chat. Follow the user's existing global and project instructions. Multi-Agent Review is enabled by default while this profile is selected.\n\n" + workflow;
  const description = 'description: "Complete the task with an independent Critic and a Judge when needed."';
  const skillPath = `skills/${skillName}/SKILL.md`;
  const files: InstallFile[] = [
    { app: "codex", root: codex, relativePath: skillPath, content: skill },
    { app: "codex", root: codex, relativePath: `skills/${skillName}/agents/openai.yaml`, content: readSource("agents/openai.yaml") },
    { app: "claude", root: claude, relativePath: skillPath, content: markdown([frontmatter[1], "disable-model-invocation: true"], workflow) },
    { app: "claude", root: claude, relativePath: "agents/multi-agent.md", content: markdown(["name: multi-agent", description], mainProfile) },
    { app: "opencode", root: opencode, relativePath: skillPath, content: skill },
    { app: "opencode", root: opencode, relativePath: "agents/multi-agent.md", content: markdown([description, "mode: primary"], mainProfile) },
    { app: "copilot", root: copilot, relativePath: skillPath, content: markdown([frontmatter[1], "disable-model-invocation: true"], workflow) },
    { app: "copilot", root: copilot, relativePath: "agents/multi-agent.agent.md", content: markdown(["name: Multi-Agent", description, "disable-model-invocation: true"], mainProfile) },
  ];

  for (const role of roles) {
    const name = `multi-agent-${role.name}`;
    const body = readSource(`references/${role.name}.md`);
    const fields = [`name: ${name}`, `description: ${JSON.stringify(role.description)}`];
    const codexPrompt = [`name = "${name}"`, `description = ${JSON.stringify(role.description)}`, `developer_instructions = ${JSON.stringify(body)}`, ""].join("\n");
    const opencodePermissions = [
      "permissions:",
      ...["edit", "shell", "subagent"].map(action => `  - { action: ${action}, resource: "*", effect: deny }`),
    ];
    files.push(
      { app: "codex", root: codex, relativePath: `agents/${name}.toml`, content: codexPrompt },
      { app: "claude", root: claude, relativePath: `agents/${name}.md`, content: markdown([...fields, "tools: Read, Grep, Glob"], body) },
      { app: "opencode", root: opencode, relativePath: `agents/${name}.md`, content: markdown([fields[1], "mode: subagent", ...opencodePermissions], body) },
      { app: "copilot", root: copilot, relativePath: `agents/${name}.agent.md`, content: markdown([...fields, 'tools: ["read", "search"]', "strict-tools-list: true", "user-invocable: false"], body) },
    );
  }

  return files;
}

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
    console.log("Usage: node skills/multi-agent-review/scripts/install.mts [--check] [--target-home DIRECTORY]");
  } else {
    const targetHome = values["target-home"];
    install(targetHome ? resolve(targetHome) : homedir(), targetHome ? {} : process.env, values.check ?? false);
  }
} catch (error) {
  console.error(`Multi-Agent Review installation failed. ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
