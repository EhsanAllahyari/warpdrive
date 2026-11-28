export const LOGIN_RETURN_COOKIE = "wd_login_return";
export const WORKSPACE_RETURN_PATH_HEADER = "x-warpdrive-workspace-return-path";

const DEFAULT_RETURN_PATH = "/";
export const WORKSPACE_WELCOME_PATH = "/welcome";
const MAX_RETURN_PATH_LENGTH = 4_096;
const WORKSPACE_PATH =
  /^\/(?:activities|campaigns|contacts|dashboard|deals|inbox|leads|pipeline|projects|settings|welcome|work|workflows)(?:\/[A-Za-z0-9_-]+)*$/;

// Forward page paths only. The privacy case route owns validation of its case selector.
export function workspaceLoginReturnPath(path: string | null): string | null {
  if (
    path === null ||
    path === "/pipeline" ||
    path.length > MAX_RETURN_PATH_LENGTH ||
    path === "/settings/privacy/requests" ||
    path.startsWith("/settings/privacy/requests/")
  ) {
    return null;
  }
  return WORKSPACE_PATH.exec(path)?.[0] === path ? path : null;
}

export function safeLoginReturnPath(raw: string | null | undefined): string {
  if (
    raw === null ||
    raw === undefined ||
    raw.length === 0 ||
    raw.length > MAX_RETURN_PATH_LENGTH ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.includes("\\")
  ) {
    return DEFAULT_RETURN_PATH;
  }

  const parsed = new URL(raw, "https://warpdrive.invalid");
  return `${parsed.pathname}${parsed.search}`;
}
