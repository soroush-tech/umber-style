# createRule.ts

## What it does

`createRule({ name, meta, create })` gives a rule of the plugin its shape: the definition's `meta` and
`create`, with `meta.docs.url` set to the section of `docs/linting.md` that is named after the rule
(`DOCS_URL#<name>`). `RuleDefinition` is the type of its argument.

## Why it exists

Each rule needs the same link to its page, and a link written by hand in each rule is one that is
wrong in one of them. The name is the only input, so the link and the rule's key in `rules` agree by
construction. Nothing else is added: a rule is the plain object both tools read, so the file takes no
part in how they run it.

## The logic

```mermaid
flowchart TD
  def["name, meta, create"] --> docs["docs: meta.docs, and url = DOCS_URL#name"]
  docs --> rule["{ meta with docs, create }"]
```

## Decisions

- The url is built after `meta.docs`, so a rule cannot give it a different one.
- `name` stays out of the result: the key of the rule in `rules` is its name, and ESLint and oxlint read no other.
