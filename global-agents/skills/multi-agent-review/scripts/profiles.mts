import { readFileSync } from "node:fs";
import { join } from "node:path";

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

export function renderFiles(userDirectory: string, environment: NodeJS.ProcessEnv): InstallFile[] {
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
