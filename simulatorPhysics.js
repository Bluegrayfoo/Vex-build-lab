import { Quaternion, Vector3 } from 'three'
export const DRIVE_ACCELERATION = 6
export const BEANBAG_CONTACT = { mass: .04, friction: .35, restitution: 0, linearDamping: .45, angularDamping: 1.2 }
export const WHEEL_FRICTION = .2
export function driveRigidBody(robot, world, rapier, halfSize, forwardInput, turn, localForward = new Vector3(0,0,1), wheels = null) {
  if (!forwardInput && !turn && robot.isSleeping()) return
  const position = robot.translation(), rotation = robot.rotation()
  const orientation = new Quaternion(rotation.x,rotation.y,rotation.z,rotation.w)
  const up = new Vector3(0,1,0).applyQuaternion(orientation)
  let grounded = false
  if (up.y > .35 && wheels) for (const wheel of wheels) {
    const probe=wheel.center.clone().applyQuaternion(orientation).add(new Vector3(position.x,position.y,position.z))
    if(world.castRay(new rapier.Ray(probe,{x:0,y:-1,z:0}),wheel.radius+.018,true,undefined,undefined,undefined,robot)){grounded=true;break}
  }
  support: if (up.y > .35 && !wheels) for (const x of [-.75,.75]) for (const z of [-.75,.75]) {
    const probe = new Vector3(x*halfSize.x,0,z*halfSize.z).applyQuaternion(orientation).add(new Vector3(position.x,position.y,position.z))
    if (world.castRay(new rapier.Ray(probe,{x:0,y:-1,z:0}),halfSize.y+.055,true,undefined,undefined,undefined,robot)) { grounded = true; break support }
  }
  if (!grounded) return
  const forward = localForward.clone().applyQuaternion(orientation); forward.y=0; forward.normalize()
  const velocity = robot.linvel(), mass = robot.mass(), dt = world.timestep
  const change = new Vector3(forward.x*forwardInput*1.1-velocity.x,0,forward.z*forwardInput*1.1-velocity.z).clampLength(0,DRIVE_ACCELERATION*dt)
  robot.applyImpulse({x:change.x*mass,y:0,z:change.z*mass},!!forwardInput || !!turn)
  const inertia = mass*(halfSize.x**2+halfSize.z**2)/3
  const spin = Math.max(-24*dt,Math.min(24*dt,turn*1.8-robot.angvel().y))
  // Differential drive must overcome tire scrub at the support contacts.
  // Add bounded motor torque, rather than forcing a target rotation.
  const scrub = turn * mass * 9.81 * Math.hypot(halfSize.x, halfSize.z) * .9 * dt
  robot.applyTorqueImpulse({x:0,y:spin*inertia + scrub,z:0},!!forwardInput || !!turn)
}

// Wheel traction uses each axle's actual direction and contact position. A single
// powered wheel can turn the chassis; motors without ground-contact wheels cannot.
export function driveWheels(robot, world, rapier, wheels, commands) {
  const q=robot.rotation(), orientation=new Quaternion(q.x,q.y,q.z,q.w), p=robot.translation()
  const center=new Vector3(p.x,p.y,p.z), dt=world.timestep
  for(const wheel of wheels) {
    const point=wheel.center.clone().applyQuaternion(orientation).add(center)
    const axle=wheel.axis.clone().applyQuaternion(orientation).normalize()
    const forward=new Vector3().crossVectors(axle,new Vector3(0,1,0))
    if(forward.lengthSq()<.2)continue
    forward.normalize()
    const hit=world.castRay(new rapier.Ray(point,{x:0,y:-1,z:0}),wheel.radius+.018,true,undefined,undefined,undefined,robot)
    if(!hit)continue
    const speed=(commands.get(wheel.id)||0)*Math.PI*4*wheel.radius
    const velocity=robot.velocityAtPoint(point), current=forward.dot(new Vector3(velocity.x,velocity.y,velocity.z))
    const impulse=Math.max(-DRIVE_ACCELERATION*dt,Math.min(DRIVE_ACCELERATION*dt,speed-current))*robot.mass()/Math.max(1,wheels.length)
    robot.applyImpulseAtPoint(forward.multiplyScalar(impulse),point,Math.abs(speed)>0)
  }
}
