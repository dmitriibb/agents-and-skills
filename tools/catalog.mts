import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { renderFiles } from "../global-agents/skills/multi-agent-review/scripts/profiles.mts";

export const appNames = {
  codex: "Codex",
  claude: "Claude Code",
  opencode: "OpenCode",
  copilot: "GitHub Copilot",
};
export type App = keyof typeof appNames;
export type Content = { app: App; path: string; bytes: Buffer };
export type Item = { id: string; label: string; files: Content[] };
export const apps = Object.keys(appNames) as App[];

function sourceFiles(directory: string, prefix = ""): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const relativePath = prefix + entry.name;
    if (entry.isDirectory()) files.push(...sourceFiles(join(directory, entry.name), relativePath + "/"));
    else if (entry.isFile()) files.push(relativePath);
    else throw new Error(`Unsupported source file ${join(directory, entry.name)}`);
  }
  return files.sort();
}

export function appRoots(directory: string, environment: NodeJS.ProcessEnv): Record<App, string> {
  return {
    codex: resolve(environment.CODEX_HOME || join(directory, ".codex")),
    claude: resolve(environment.CLAUDE_CONFIG_DIR || join(directory, ".claude")),
    opencode: resolve(environment.XDG_CONFIG_HOME || join(directory, ".config"), "opencode"),
    copilot: resolve(environment.COPILOT_HOME || join(directory, ".copilot")),
  };
}

export function loadCatalog(source: string, directory: string, environment: NodeJS.ProcessEnv): Item[] {
  const rules = readFileSync(join(source, "AGENTS.md"));
  const catalog: Item[] = [{ id: "instructions", label: "Default agent instructions", files: [
    { app: "codex", path: "AGENTS.md", bytes: rules },
    { app: "claude", path: "CLAUDE.md", bytes: rules },
    { app: "opencode", path: "AGENTS.md", bytes: rules },
    { app: "copilot", path: "copilot-instructions.md", bytes: rules },
    { app: "copilot", path: "instructions/global-agent.instructions.md", bytes: Buffer.concat([
      Buffer.from('---\napplyTo: "**"\n---\n\n'), rules,
    ]) },
  ] }];

  const skillRoot = join(source, "skills");
  for (const entry of readdirSync(skillRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = entry.name;
    const skillDirectory = join(skillRoot, name);
    if (!entry.isDirectory() || !existsSync(join(skillDirectory, "SKILL.md"))) continue;
    if (name === "multi-agent-review") {
      const files = renderFiles(directory, environment).map(file => ({
        app: file.app as App, path: file.relativePath, bytes: Buffer.from(file.content),
      }));
      catalog.push({ id: `skill:${name}`, label: "Multi-Agent Review (skill + profiles)", files });
    } else {
      const files = sourceFiles(skillDirectory).flatMap(file => {
        const bytes = readFileSync(join(skillDirectory, file));
        return apps.map(app => ({ app, path: `skills/${name}/${file}`, bytes }));
      });
      catalog.push({ id: `skill:${name}`, label: name, files });
    }
  }

  const agentRoot = join(source, "agents");
  if (!existsSync(agentRoot)) return catalog;
  const formats = { codex: ".toml", claude: ".md", opencode: ".md", copilot: ".agent.md" };
  for (const entry of readdirSync(agentRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const files = apps.flatMap(app => {
      const format = formats[app];
      const definition = join(agentRoot, entry.name, app + format);
      if (!existsSync(definition)) return [];
      return [{ app, path: `agents/${entry.name}${format}`, bytes: readFileSync(definition) }];
    });
    if (files.length > 0) catalog.push({ id: `agent:${entry.name}`, label: `${entry.name} (agent)`, files });
  }
  return catalog;
}
