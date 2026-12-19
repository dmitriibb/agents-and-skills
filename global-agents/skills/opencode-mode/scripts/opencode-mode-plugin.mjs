import { getLayout, readExcludedGroups, resolveGroups } from "./mode-lib.mjs";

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

// At startup: every global skill stays available, except the skills listed in
// excluded groups, which get an in-memory "deny" rule so OpenCode hides them.
export default async function opencodeModePlugin() {
  return {
    config(config) {
      const layout = getLayout();
      let resolved;

      try {
        resolved = resolveGroups(readExcludedGroups(layout), layout);
      } catch (error) {
        console.warn(
          `[opencode-mode] Could not read the excluded groups; no skills are hidden. ${error instanceof Error ? error.message : String(error)}`,
        );
        return;
      }
      for (const warning of resolved.warnings) console.warn(`[opencode-mode] ${warning}`);
      if (resolved.hidden.length === 0) return;

      if (typeof config.permission === "string" && config.permission !== "allow") {
        console.warn(
          `[opencode-mode] Top-level permission is "${config.permission}"; excluded groups were not applied.`,
        );
        return;
      }

      const permission =
        config.permission && typeof config.permission === "object"
          ? { ...config.permission }
          : config.permission === "allow"
            ? { "*": "allow" }
            : {};

      // Add deny rules only for hidden skills. All other user rules stay as they are.
      const skillRules = normalizeSkillRules(permission);
      for (const skill of resolved.hidden) skillRules[skill] = "deny";

      permission.skill = skillRules;
      config.permission = permission;
    },
  };
}
