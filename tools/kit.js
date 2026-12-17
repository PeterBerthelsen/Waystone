// Create a handoff file for a model that has no file access and a schema for constrained generation.
import { brief, choices, sample } from '../engine/blueprint.js'
import { writeFileSync,mkdirSync } from 'node:fs'
mkdirSync('docs',{recursive:true})
const properties = {
  title: {
    type: 'string',
    minLength: 1,
    maxLength: 40,
    pattern:
      '^[^<>\\u0000-\\u001f]*[^\\s<>\\u0000-\\u001f][^<>\\u0000-\\u001f]*$',
  },
  seed: { type: 'integer', minimum: 0, maximum: 99999 },
}
for (const [key, list] of Object.entries(choices)) {
  properties[key] =
    key === 'course'
      ? { type: 'array', minItems: 4, maxItems: 16, items: { enum: list } }
      : { enum: list }
}
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(sample).filter((k) => k !== 'ability'),
  if: { properties: { mode: { const: 'survive' } } },
  then: {
    properties: {
      ability: { not: { const: 'magnet' } },
      course: {
        items: { enum: ['weave', 'patrol', 'boost'] },
        contains: { enum: ['weave', 'patrol'] },
      },
    },
  },
}
writeFileSync('docs/game.schema.json', JSON.stringify(schema, null, 2) + '\n')
writeFileSync('docs/MODEL.txt', brief + '\n')
