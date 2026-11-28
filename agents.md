# Agent Workflow

## Before making changes

- Check the current branch and working-tree status, then fetch from `origin`.
- If the branch is behind its upstream, pull the changes before editing. Prefer a fast-forward pull; preserve local work and stop if it cannot be integrated safely.

## After making changes

- Build the affected project with `npm run build` and launch it with the configured VS Code debug profile. The default profile is `Corrupta (Web)` in `.vscode/launch.json` (F5); confirm that the browser opens the game.
- If the build or debug launch fails, do not claim verification succeeded or push the change; report the failure.
- After successful verification, create a focused commit with an appropriate message and push it to the current branch.
- If the push is rejected because the remote advanced, fetch and integrate those changes before retrying. Never force-push unless explicitly requested.
