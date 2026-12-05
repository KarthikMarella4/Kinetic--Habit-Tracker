export const WORKSPACE_ID_KEY = "kinetic_workspace_id";
export const DEFAULT_WORKSPACE_ID = "kinetic_primary";

/**
 * Resolve the active workspace ID from localStorage, migrating legacy random kw_* keys
 * or missing values to the persistent default workspace.
 */
export function resolveWorkspaceId(): string {
  if (typeof window === "undefined") return DEFAULT_WORKSPACE_ID;
  try {
    let saved = localStorage.getItem(WORKSPACE_ID_KEY)?.trim() || "";
    if (saved.length < 6 || /^kw_[a-z0-9]+_[a-z0-9]+$/i.test(saved)) {
      saved = DEFAULT_WORKSPACE_ID;
      localStorage.setItem(WORKSPACE_ID_KEY, saved);
    }
    return saved;
  } catch (_) {
    return DEFAULT_WORKSPACE_ID;
  }
}
