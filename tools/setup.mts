import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { apps, appNames, appRoots, loadCatalog } from "./catalog.mts";
import { navigate, type Choice } from "./menu.mts";
import { applySelection, itemStatus, readState } from "./sync.mts";

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      yes: { type: "boolean" },
      "target-home": { type: "string" },
    },
  });
  const [command = "setup"] = positionals;
  if (positionals.length > 1 || !["setup", "config", "status"].includes(command)) throw new Error("Expected setup, config, or status.");
  if (values.help) {
    console.log("Usage: setup [setup|config|status] [--yes] [--target-home DIRECTORY]");
    return;
  }

  const checkout = fileURLToPath(new URL("..", import.meta.url));
  const userDirectory = values["target-home"] ? resolve(values["target-home"]) : homedir();
  const environment = values["target-home"] ? {} : process.env;
  const data = join(userDirectory, ".agents", "agents-and-skills");
  const state = readState(join(data, "state.json"));
  const catalog = loadCatalog(join(checkout, "global-agents"), userDirectory, environment);
  const roots = appRoots(userDirectory, environment);
  const available = new Set(catalog.map(item => item.id));
  const selection = {
    apps: [...(state?.apps ?? apps)],
    items: (state?.items ?? catalog.map(item => item.id)).filter(id => available.has(id)),
  };

  const choices: Choice[] = [
    ...apps.map(app => ({
      section: "Apps",
      label: () => `[${selection.apps.includes(app) ? "x" : " "}] ${appNames[app]}`,
      toggle: () => { selection.apps = toggle(selection.apps, app); },
    })),
    ...catalog.map(item => ({
      section: "Agents and skills",
      label: () => `[${selection.items.includes(item.id) ? "x" : " "}] ${item.label} — ${itemStatus(item, selection, roots, state)}`,
      toggle: () => { selection.items = toggle(selection.items, item.id); },
    })),
  ];
  const removed = state?.items.filter(id => !available.has(id)) ?? [];
  const notice = removed.length ? `Removed from repo. Apply to clean up: ${removed.join(", ")}` : "";

  if (command === "status") {
    printChoices(choices, notice);
    return;
  }
  if (values.yes) {
    applySelection(data, checkout, catalog, selection, roots);
    return;
  }
  const interactive = process.stdin.isTTY && process.stdout.isTTY &&
    (process.platform === "win32" || process.env.TERM !== "dumb");
  const apply = interactive
    ? await navigate(choices, notice)
    : await numberedMenu(choices, notice);
  if (apply) applySelection(data, checkout, catalog, selection, roots);
}

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter(selected => selected !== value) : [...values, value];
}

function printChoices(choices: Choice[], notice: string): void {
  let section = "";
  choices.forEach((choice, index) => {
    if (choice.section !== section) {
      section = choice.section;
      console.log(`\n${section}`);
    }
    console.log(`  ${index + 1}. ${choice.label()}`);
  });
  if (notice) console.log(`\n${notice}`);
}

async function numberedMenu(choices: Choice[], notice: string): Promise<boolean> {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const input = terminal[Symbol.asyncIterator]();
    while (true) {
      printChoices(choices, notice);
      process.stdout.write("\nEnter numbers to toggle, a to Apply, or q to quit: ");
      const result = await input.next();
      if (result.done) return false;
      const answer = result.value.trim().toLowerCase();
      if (answer === "q") return false;
      if (answer === "a") return true;
      const numbers = answer.split(/[ ,]+/).map(Number);
      if (numbers.some(number => !Number.isInteger(number) || number < 1 || number > choices.length)) {
        console.log("Choose one or more numbers from the list.");
        continue;
      }
      for (const number of new Set(numbers)) choices[number - 1].toggle();
    }
  } finally {
    terminal.close();
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
