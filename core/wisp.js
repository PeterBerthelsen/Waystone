// This optional policy is pure data. Each turn picks one instruction for each wisp.
const moves = ['wait', 'seek', 'flee', 'east', 'west', 'north', 'south']
const sequence = {
  type: 'array',
  minItems: 1,
  maxItems: 6,
  items: { enum: moves },
}
export const wispSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['radius', 'idle', 'alert'],
  properties: {
    radius: { type: 'integer', minimum: 2, maximum: 7 },
    idle: sequence,
    alert: sequence,
  },
}
export function checkWisp(policy) {
  if (
    !policy ||
    typeof policy !== 'object' ||
    Array.isArray(policy) ||
    Object.keys(policy).length !== 3 ||
    !Object.keys(policy).every((k) => wispSchema.required.includes(k)) ||
    !Number.isInteger(policy.radius) ||
    policy.radius < 2 ||
    policy.radius > 7 ||
    ![policy.idle, policy.alert].every(
      (arr) =>
        Array.isArray(arr) &&
        arr.length >= 1 &&
        arr.length <= 6 &&
        Array.from(arr).every((k) => moves.includes(k)),
    )
  )
    throw Error('Invalid wisp behavior')
}
