import { NodeIO } from '@gltf-transform/core'
import { dedup, prune, resample } from '@gltf-transform/functions'
import validator from 'gltf-validator'
import assert from 'node:assert/strict'
export async function optimize(input) {
  const io = new NodeIO()
  const doc = await io.readBinary(input)
  const scene = doc.getRoot().listScenes()[0]
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getSkin()) continue
    const parent = node.getParentNode()
    if (parent) {
      assert(!parent.getParentNode())
      assert.deepEqual(parent.getTranslation(), [0, 0, 0])
      assert.deepEqual(parent.getRotation(), [0, 0, 0, 1])
      assert.deepEqual(parent.getScale(), [1, 1, 1])
      parent.removeChild(node)
      scene.addChild(node)
    }
  }
  await doc.transform(dedup(), resample(), prune())
  const output = await io.writeBinary(doc)
  const { issues } = await validator.validateBytes(output)
  assert.equal(
    issues.numErrors + issues.numWarnings,
    0,
    JSON.stringify(issues.messages.slice(0, 3)),
  )
  return output
}
