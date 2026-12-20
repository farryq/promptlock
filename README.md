# promptlock

[![npm version](https://img.shields.io/npm/v/@farryq/promptlock)](https://www.npmjs.com/package/@farryq/promptlock)
[![CI](https://github.com/farryq/promptlock/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/promptlock/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency prompt-file integrity lockfile CLI. Pin CRLF-normalized SHA-256 hashes and token counts of your prompt files in `prompt.lock.json` and catch unreviewed prompt drift in CI.

## Install

```bash
npx @farryq/promptlock --help
# or globally
npm install -g @farryq/promptlock
```

## Usage

```bash
# Generate prompt.lock.json
promptlock lock prompts/

# Verify prompts in CI
promptlock check prompts/ --lockfile prompt.lock.json --format markdown
```

## GitHub Action

```yaml
- uses: farryq/promptlock@v0.2.0
  with:
    dir: prompts
    lockfile: prompt.lock.json
```

## Related Tools

- [`@farryq/promptpack`](https://github.com/farryq/promptpack) — Prompt bundle compiler & SHA-256 checksum locker
- [`@farryq/promptmerge`](https://github.com/farryq/promptmerge) — Prompt include/partial assembler
- [`@farryq/promptfmt`](https://github.com/farryq/promptfmt) — Prompt formatter & XML-tag linter
- [`@farryq/agentlock`](https://github.com/farryq/agentlock) — Full AI Agent repo integrity lockfile CLI

## License

MIT © farryq
