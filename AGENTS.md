# Project navigation with Graphify

The project includes Graphify's local code knowledge graph and a project-scoped Codex skill.
Use `graphify-out/GRAPH_REPORT.md` for architecture or `graphify def`, `graphify callers`,
`graphify outline`, `graphify query` for targeted navigation. Treat inferred relationships as
hints: inspect the cited source and run tests before making changes.

Install the pinned developer-only tool separately (`uv tool install graphifyy==0.9.133`),
then refresh the graph from the repository root with:

```
graphify extract . --code-only
graphify cluster-only . --no-label
```

This setup intentionally uses local structural extraction only. Do not send project files
or credentials to hosted services or call paid semantic/labeling APIs without user approval.
Graphify is not part of the production server or browser extension. It is not required to run tests.
