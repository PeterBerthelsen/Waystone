// Opt-in Rapier adapters are loaded only by packs that require rigid bodies.
export async function physics(dimensions = 2, gravity = -9.81) {
  if (![2, 3].includes(dimensions))
    throw Error('Choose two or three dimensions')
  const R =
    dimensions === 2
      ? (await import('@dimforge/rapier2d-compat')).default
      : (await import('@dimforge/rapier3d-compat')).default
  await R.init()
  const vector = ([x, y, z = 0]) => (dimensions === 2 ? { x, y } : { x, y, z })
  let world = new R.World(vector([0, gravity, 0]))
  const entities = new Map()
  function add(id, config) {
    if (entities.has(id)) throw Error('Duplicate physics body')
    const {
      pos,
      half,
      radius,
      fixed = false,
      sensor = false,
      ccd = false,
      groups = 0xffffffff,
      restitution = 0,
    } = config
    const body = world.createRigidBody(
      (fixed ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic())
        .setTranslation(...pos)
        .setCcdEnabled(ccd),
    )
    const desc = radius
      ? R.ColliderDesc.ball(radius)
      : R.ColliderDesc.cuboid(...half)
    world.createCollider(
      desc
        .setSensor(sensor)
        .setCollisionGroups(groups)
        .setRestitution(restitution),
      body,
    )
    entities.set(id, body.handle)
    return body
  }
  const get = (id) => world.getRigidBody(entities.get(id))
  return {
    add,
    get,
    remove(id) {
      world.removeRigidBody(get(id))
      entities.delete(id)
    },
    joint(a, b, p1, p2, distance) {
      return world.createImpulseJoint(
        R.JointData.rope(distance, vector(p1), vector(p2)),
        get(a),
        get(b),
        true,
      )
    },
    ray(pos, dir, distance) {
      return world.castRay(new R.Ray(vector(pos), vector(dir)), distance, true)
    },
    tick(n = 1) {
      for (let i = 0; i < n; i++) world.step()
    },
    checkpoint() {
      return { data: world.takeSnapshot(), handles: [...entities] }
    },
    restore(snapshot) {
      const next = R.World.restoreSnapshot(snapshot.data)
      world.free()
      world = next
      entities.clear()
      for (const [k, h] of snapshot.handles) entities.set(k, h)
    },
    dispose() {
      world.free()
      entities.clear()
    },
  }
}
