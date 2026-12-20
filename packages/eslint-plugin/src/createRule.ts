import type { Rule } from 'eslint'

/** The page that describes every rule: `docs/linting.md`, one section for each rule, by its name. */
export const DOCS_URL = 'https://github.com/soroush-tech/umber-style/blob/main/docs/linting.md'

/** What a rule is written as: its `meta` without the documentation link, and its `create`. */
export interface RuleDefinition {
  name: string
  meta: Rule.RuleMetaData
  create: Rule.RuleModule['create']
}

/** A rule of the plugin: the definition, with the link to the section of the docs that describes it. */
export function createRule({ name, meta, create }: RuleDefinition): Rule.RuleModule {
  return { meta: { ...meta, docs: { ...meta.docs, url: `${DOCS_URL}#${name}` } }, create }
}
