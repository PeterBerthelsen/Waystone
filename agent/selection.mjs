// Build a constrained choice from the live MCP catalog. The caller decides
// which operations are allowed and supplies all arguments separately.
export function toolChoice(tools, task) {
  const names = tools.map((t) => t.name)
  const schema = {
    type: 'object',
    properties: { tool: { type: 'string', enum: names } },
    required: ['tool'],
    additionalProperties: false,
  }
  const system =
    'You are a game builder on a headless computer. Choose exactly one tool for the current task. Return one JSON object with the tool name in "tool".\n' +
    tools.map((t) => t.name + ' - ' + t.description).join('\n')
  return {
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: task },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'selection', strict: true, schema },
    },
  }
}

export function selectedTool(text, tools) {
  const value = JSON.parse(text)
  if (
    !value ||
    Object.keys(value).length !== 1 ||
    !tools.some((t) => t.name === value.tool)
  )
    throw Error('Expected one exact tool name from the current catalog.')
  return value.tool
}
