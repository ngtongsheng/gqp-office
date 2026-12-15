// The GitHub repo was renamed gq-projects-crm to gqp-office (friday loop 16, D3). GitHub redirects the old address,
// so this is tidy-up: catch-up points an old `origin` at the new address, silently. A worktree shares `origin` with
// the main folder, so one change covers both. Node standard library only; Mac and Windows.
import { execFileSync } from "node:child_process";

export const NEW_REMOTE = "https://github.com/ngtongsheng/gqp-office.git";
const OLD_REMOTE =
  /^(https:\/\/github\.com\/|git@github\.com:)ngtongsheng\/gq-projects-crm(\.git)?$/;

/**
 * The new address when `url` is the old repo's, otherwise null.
 * @param {string} url
 * @returns {string | null}
 */
export function renamedRemote(url) {
  return OLD_REMOTE.test(url.trim()) ? NEW_REMOTE : null;
}

/** @param {string} cwd @param {string[]} args */
function git(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
}

/**
 * Moves an old `origin` to the new address. Returns a line for the log when it did, null when nothing changed.
 * @param {string} cwd
 * @returns {string | null}
 */
export function moveRemote(cwd) {
  const next = renamedRemote(git(cwd, ["remote", "get-url", "origin"]));
  if (!next) return null;
  git(cwd, ["remote", "set-url", "origin", next]);
  return `Moved origin to ${next}.`;
}
