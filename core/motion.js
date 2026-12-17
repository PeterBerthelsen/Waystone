// Public data contract. Times in seconds, normalized controls in [0,1].
// Accents are [phase, gaze yaw, head nod, arm spread] with angles in degrees.
export const actions = ['Idle', 'Walk', 'Run', 'Jump', 'React', 'Wave', 'Bow']
export const lengths = [2.4, 1.04, 0.64, 1, 0.72, 1.6, 1.8]
export const rigid = ['fox', 'hare', 'panda']
export const looping = (name) =>
  actions.indexOf(name) >= 0 && actions.indexOf(name) < 3
export const standard = (action) => ({
  seconds: lengths[actions.indexOf(action)],
  energy: 0.6,
  weight: 0.45,
  follow: 0.65,
  ...(action === 'Jump' ? { height: 0.45 } : {}),
  accents: [],
})
const num = (minimum, maximum) => ({ type: 'number', minimum, maximum })
export const motionSchema = (action) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(standard(action)),
  properties: {
    seconds: num(0.35, 5),
    energy: num(0, 1),
    weight: num(0, 1),
    follow: num(0, 1),
    ...(action === 'Jump' ? { height: num(0.08, 0.85) } : {}),
    accents: {
      type: 'array',
      maxItems: 5,
      items: {
        type: 'array',
        minItems: 4,
        maxItems: 4,
        items: [num(0.05, 0.95), num(-38, 38), num(-18, 18), num(-10, 28)],
      },
    },
  },
})
export function checkClip(action, data) {
  if (
    !actions.includes(action) ||
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data)
  )
    throw Error('Choose a supported action and motion object.')
  const spec = motionSchema(action)
  for (const k of Object.keys(data))
    if (!Object.hasOwn(spec.properties, k))
      throw Error('Unknown motion field ' + k)
  const check = (v, b, key) => {
    if (!Number.isFinite(v) || v < b.minimum || v > b.maximum)
      throw Error(key + ' must be ' + b.minimum + ' to ' + b.maximum)
  }
  for (const k of spec.required)
    if (k !== 'accents') check(data[k], spec.properties[k], k)
  if (!Array.isArray(data.accents) || data.accents.length > 5)
    throw Error('Use zero to five accents')
  let prev = 0
  for (const row of data.accents) {
    if (!Array.isArray(row) || row.length !== 4)
      throw Error('Each accent must have four numbers')
    row.forEach((x, i) =>
      check(x, spec.properties.accents.items.items[i], 'Accent ' + (i + 1)),
    )
    if (row[0] - prev < 0.049)
      throw Error('Keep accents in order, at least 0.05 apart')
    prev = row[0]
  }
  return structuredClone(data)
}
export function checkSet(set) {
  if (
    !set ||
    typeof set !== 'object' ||
    Array.isArray(set) ||
    !Object.keys(set).length
  )
    throw Error('Expected an action map')
  for (const [name, clip] of Object.entries(set)) checkClip(name, clip)
  return structuredClone(set)
}
