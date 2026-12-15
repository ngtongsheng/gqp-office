import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { moveRemote, NEW_REMOTE, renamedRemote } from "./move-remote.mjs";

describe("renamedRemote", () => {
  it.each([
    "https://github.com/ngtongsheng/gq-projects-crm",
    "https://github.com/ngtongsheng/gq-projects-crm.git",
    "git@github.com:ngtongsheng/gq-projects-crm",
    "git@github.com:ngtongsheng/gq-projects-crm.git",
    "https://github.com/ngtongsheng/gq-projects-crm.git\n",
  ])("moves the old address %j to the new one", (url) => {
    expect(renamedRemote(url)).toBe(NEW_REMOTE);
  });

  it.each([
    NEW_REMOTE,
    "https://github.com/ngtongsheng/gqp-office",
    "https://github.com/someone/gq-projects-crm.git",
    "https://github.com/ngtongsheng/gq-projects-crm-fork.git",
    "",
  ])("leaves %j alone", (url) => {
    expect(renamedRemote(url)).toBeNull();
  });
});

describe("moveRemote", () => {
  function repoWithOrigin(url: string) {
    const top = mkdtempSync(join(tmpdir(), "move-remote-"));
    execFileSync("git", ["init", "--quiet"], { cwd: top });
    execFileSync("git", ["remote", "add", "origin", url], { cwd: top });
    return top;
  }
  const origin = (top: string) =>
    execFileSync("git", ["remote", "get-url", "origin"], {
      cwd: top,
      encoding: "utf8",
    }).trim();

  it("sets origin to the new address and says so for the log", () => {
    const top = repoWithOrigin(
      "git@github.com:ngtongsheng/gq-projects-crm.git",
    );
    expect(moveRemote(top)).toContain(NEW_REMOTE);
    expect(origin(top)).toBe(NEW_REMOTE);
  });

  it("leaves any other origin as it is", () => {
    const top = repoWithOrigin("https://example.com/other.git");
    expect(moveRemote(top)).toBeNull();
    expect(origin(top)).toBe("https://example.com/other.git");
  });
});
