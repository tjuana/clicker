# Media and repository size

[VIS-00](../05-visual/RESEARCH.md) · [Production inventory](../05-visual/PRODUCTION.md)

Research images moved out of Git on November 28, 2026 (783850a). Keep heavy materials in the shared local `.studio/`, including previews and future VIS-01 frames. Embedded illustrations require separate approval. For an approved exception store one optimized copy (for example WebP) beside its document. Do not enable Git LFS.

## One physical copy per clone

Keep the directory at the primary worktree root. Other worktrees use a local `.studio` symlink. Never commit either. Root `.gitignore` covers the directory with `/.studio/` and the link with `/.studio`. This clone's local `.git/info/exclude` also protects older branches.

| Category under .studio/ | Contents |
|---|---|
| references, moodboards | Original references, selections and boards |
| concepts, ai-generations | Sketches, variations and raw generations |
| blender, models, textures | .blend files, backups, intermediate exports, maps and baked materials |
| renders, animations | Frames, previews, comparisons, clips and motion data |
| video, audio | Edits, footage, original and processed recordings |
| experiments | Temporary trials, caches and diagnostics |

Create subdirectories as needed, e.g. `.studio/renders/VIS-00/R003/v02/`. Allocate distinct IDs or versions for parallel work. Preserve others' work. Use relative Blender asset paths inside the shared folder. Publishing a runtime asset in the build directory requires a separate decision and rights review. Leave existing game assets in place.

## Connecting another worktree

On macOS check `git worktree list`, then run from the new worktree root in the same conventional clone with its shared .git directory in the main tree.

```sh
common=$(git rev-parse --path-format=absolute --git-common-dir) &&
studio="$(dirname "$common")/.studio" &&
test -d "$studio" &&
test ! -e .studio && test ! -L .studio &&
git check-ignore -q -- .studio &&
ln -s "$studio" .studio
```

If the path is occupied or ignore rules are missing, stop and inspect manually. Never replace an existing directory. Compare `(cd .studio && pwd -P)` in both trees. Recheck links after moving the primary tree. Git cannot recover local originals. Back up valuable materials separately before cleanup or removal. Never clean ignored files here. Git exclusions cannot prevent exposure through public dev servers, sync or external AI services.

## Session handoff

Commit documentation, text metadata, prompts, settings and verifiable scripts outside .studio. Record a short note in the relevant specification. Separate reusable automation from results once a working script exists. Exclude ZIPs, videos, .blend files, intermediate textures, caches, private URLs and keys.

Record ID, version, author, source URL or identifier, rights, purpose, path relative to .studio, acquisition method and conclusion. For generations include available model and version, prompt, seed, settings, manual edits and repeatability limits. Record checksums and backup locations for important originals where useful. Explain observations in text for readers without images. Target local previews up to 1600 px on the long side and 300 KB. Save a separate crop if needed.

Before committing check `git status --short --untracked-files=all`, `git diff --cached --stat` and empty output from `git ls-files -- .studio`. Never force-add media. Deleting a large file in a later revision leaves it in history.
