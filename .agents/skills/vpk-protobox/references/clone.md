# Clone a project or component

A clone is a side branch of the prototype for trying another direction: different content, layout, interaction, motion, or a new UI. It is cut from the registered personal branch, lives in its own native worktree, and never merges into the team branch. VPK shows it on the existing routes with `?clone=<clone-slug>`.

A native branch always holds the whole prototype. What the user chooses is what VPK shows from it:

| Request | Command | VPK shows |
| --- | --- | --- |
| Clone the project | `pnpm run protobox:clone create <vpk-slug> <clone-slug>` | The project route and every component route. |
| Clone one component | `pnpm run protobox:clone create <vpk-slug> <clone-slug> --component <directory>` | Only that component's routes. Repeat `--component` for more. |

`<directory>` is the component's `directory` in the project's `protobox.json`; `pnpm run list:protobox-links` prints them. Add `--name "<label>"` for a readable name.

## Create the clone

1. Run every clone command in the checkout that shows VPK, normally the main checkout. Its ignored `output/protobox/<vpk-slug>/clones.json` lists the clones and their saved builds sit beside it, so another checkout doesn't see them.
2. Check the registered personal checkout first. The clone starts from its last commit. Uncommitted edits stay behind, and the command says so. Commit them first when the user wants them in the clone.
3. Run the create command in the background. It adds the branch `<team>/<prototype>-<clone-slug>/<user>`, a worktree beside the personal one, and the registry entry, then installs dependencies in the clone with the record's `clone.install` command. The install is the slow step: a Butter clone took 33 minutes on a busy machine. Create one clone at a time. Pass `--branch <name>` when the personal branch is not `<team>/<prototype>/<user>`, and `--from <checkout>` to copy another checkout.
4. A project needs a `clone` entry in its `protobox.json` before its first clone: `script` is the package script that builds one clone by slug, `install` is the native install command, and `skipRoutes` lists recorded routes that can't show a clone.

## Edit and show the clone

1. Edit the clone in its own worktree, with the native repository's rules. The personal checkout and its live preview are unaffected.
2. Build the snapshot: `pnpm run protobox:clone build <vpk-slug> <clone-slug>`. It builds the clone's worktree as it stands, including uncommitted edits. A Butter build takes 3 to 4 minutes and up to 12 GB of memory, so run it in the background and one at a time.
3. Open a route from `pnpm run list:protobox-links` with `?clone=<clone-slug>`. One build serves the project and all of its components. The frame names the reason when the clone is unknown, has no build, or wasn't cloned for that component.
4. Clone routes show the saved build, so rebuild after each round of edits. For hot reload while editing, open the clone's branch as a [native preview](setup-preview.md#open-a-native-branch-preview) and build once the change is ready to compare in VPK.
5. Compare by opening the same route with and without `?clone=`.

## Keep clones current

After [pulling team changes](branch-sync.md#pull-team-changes) into the personal branch, run `pnpm run protobox:clone sync <vpk-slug>` (add a clone slug for one). It merges the personal branch into each clone locally. A clone with uncommitted edits is skipped, and a conflicted merge is left in the clone's worktree: resolve it there in favor of what the clone is trying, keeping the incoming team behavior everywhere else. Rebuild a clone that received a merge.

## Promote or drop a clone

- Keep clones off the team branch. `--ship` delivers the personal branch only. Push a clone branch only when the user asks, for a backup or to share the branch, and never open a PR from it into the team branch.
- To adopt a clone, merge its branch into the registered personal branch when the user asks, verify the connected preview, then ship as usual. To adopt part of it, bring those commits or files over instead.
- When a clone is finished, run `pnpm run protobox:clone remove <vpk-slug> <clone-slug>`. It forgets the clone in VPK and deletes its saved builds. The native branch and worktree stay; remove them with `git worktree remove <worktree>` and `git branch -D <branch>` only when the user confirms that exact branch.

## Report

Give the clone's name, branch and short HEAD, whether the build includes uncommitted edits, and the VPK routes that open it.
