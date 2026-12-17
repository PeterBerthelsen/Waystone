# Local inference

Use `node waystone.mjs doctor`. Set WAYSTONE_API to the loopback server including /v1 and WAYSTONE_MODEL to a listed model ID. A model used by the calling agent may not expose its own endpoint. In that case the agent can still direct the engine through an explicit brief and `--model off`. WAYSTONE_LOW_MEMORY=1 defaults to 2D without overriding explicit 3D or character requests. Blender is optional. For the eight generative tasks see the Wave 3 guide in the checkout.
