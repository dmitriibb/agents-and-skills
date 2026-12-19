import { getLayout, readEnabledModes, resolveModes } from "./mode-lib.mjs";

function normalizeSkillRules(permission) {
  if (!permission || typeof permission !== "object" || Array.isArray(permission)) {
    return {};
  }

  const existing = permission.skill;
  if (!existing) return {};
  if (typeof existing === "string") return { "*": existing };
  if (typeof existing === "object" && !Array.isArray(existing)) {
    return { ...existing };
  }
  return {};
}

export default async function opencodeModePlugin() {
  return {
    config(config) {
      const layout = getLayout();
      let resolved;

      try {
        resolved = resolveModes(readEnabledModes(layout), layout);
      } catch (error) {
        console.warn(
          `[opencode-mode] Could not load the saved mode; using default. ${error instanceof Error ? error.message : String(error)}`,
        );
        resolved = resolveModes([], layout);
      }

      if (typeof config.permission === "string" && config.permission !== "allow") {
        console.warn(
          `[opencode-mode] Top-level permission is "${config.permission}"; mode filtering was skipped.`,
        );
        return;
      }

      const permission =
        config.permission && typeof config.permission === "object"
          ? { ...config.permission }
          : config.permission === "allow"
            ? { "*": "allow" }
            : {};

      const skillRules = normalizeSkillRules(permission);

      // Remove only exact-name rules for the global skills this plugin manages.
      // Broader user rules such as "*" or "internal-*" remain authoritative.
      for (const skill of resolved.allSkills) delete skillRules[skill];
      for (const skill of resolved.inactive) skillRules[skill] = "deny";

      permission.skill = skillRules;
      config.permission = permission;
    },
  };
}
