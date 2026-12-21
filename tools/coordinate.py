"""Route Clicker file ownership or run the shared verification sequence."""
import argparse
import json
import os
from pathlib import Path, PurePosixPath
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
STEPS = (
    "pnpm install --frozen-lockfile",
    "pnpm check",
    "pnpm typecheck",
    "pnpm test",
    "pnpm --filter @clicker/app run build",
)


def owner(path):
    p = PurePosixPath(path)
    if p.is_absolute() or ".." in p.parts:
        raise ValueError(f"Expected repository-relative path: {path}")
    path = str(p)
    if path.startswith(("apps/game/test/", "apps/game/e2e/")) or (
        len(p.parts) >= 4 and p.parts[0] == "packages" and p.parts[2] == "test"
    ):
        return "qa"
    if path.startswith(("packages/game/", "packages/protocol/", "apps/game/src/worker/")):
        return "engine"
    if path.startswith("apps/game/src/client/scene/"):
        return "graphics"
    if path.startswith("apps/game/src/client/") or path == "apps/game/index.html":
        return "ui"
    return "review"


def changes():
    paths = set()
    for args in (["diff", "--no-renames", "--name-only", "-z", "HEAD"],
                 ["ls-files", "-z", "--others", "--exclude-standard"]):
        data = subprocess.check_output(["git", *args], cwd=ROOT)
        paths.update(os.fsdecode(x) for x in data.split(b"\0") if x)
    return sorted(paths)


def checks():
    spec = (ROOT / ".claude/commands/checks.md").read_text(encoding="utf-8")
    if "\x60\x60\x60bash\n" + "\n".join(STEPS) + "\n\x60\x60\x60" not in spec:
        raise ValueError("Check sequence drift. Reconcile with .claude/commands/checks.md")
    try:
        for step in STEPS:
            print("+", step, flush=True)
            result = subprocess.run(step.split(), cwd=ROOT)
            if result.returncode:
                print("Failed:", step, file=sys.stderr)
                return 1
        dist = ROOT / "apps/game/dist"
        if not (dist / "clicker/index.js").is_file() or not (dist / "client").is_dir():
            raise ValueError("Missing Worker or client build output")
        print("Worker and client outputs present")
        return 0
    finally:
        subprocess.run(["git", "status", "--short", "--branch"], cwd=ROOT, check=True)


def main():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("checks")
    commands.add_parser("route").add_argument("paths", nargs="*")
    args = parser.parse_args()
    if args.action == "checks":
        return checks()
    lanes = {}
    for path in sorted(set(args.paths or changes())):
        lanes.setdefault(owner(path), []).append(path)
    print(json.dumps(lanes, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
