# Contributing

Keep the wedge narrow: one completed JSONL trace plus one YAML contract in, three deterministic review artifacts out.

Before proposing a change, run:

```bash
npm test
npm run demo
npm run pack:smoke
```

Do not add network calls, token reads, or publish scripts.
