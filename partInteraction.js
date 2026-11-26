import { Mesh } from 'three'

const ignoreRaycast = () => null
// Fiber skips undefined props; restoring undefined after a ghost leaves its
// no-op raycast installed. Always provide the real method on committed parts.
export const partRaycast = interactive => interactive ? Mesh.prototype.raycast : ignoreRaycast
