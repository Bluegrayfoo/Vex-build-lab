import { newId } from "./browserCompat";
const codeIdent = value => String(value || 'value').trim().replace(/[^a-zA-Z0-9_]/g, '_').replace(/^[0-9]/, '_$&') || 'value'
const codeNumber = value => Number.isFinite(Number(value)) ? Number(value) : 0
const codeDevice = (fields, fallback = 'Motor1') => codeIdent(fields.device || fallback)
const codeEnum = value => String(value || '').replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()
const portOptions = ['PORT1', 'PORT2', 'PORT3', 'PORT4', 'PORT5', 'PORT6', 'PORT7', 'PORT8', 'PORT9', 'PORT10', 'PORT11', 'PORT12']
const codeBlockPaletteLabel = block => (block.paletteLabel || block.label || block.id).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim() || block.id
const CODE_BLOCKS = [
  { id: 'when-started', category: 'Events', kind: 'hat', label: 'when started', color: '#ffd400', code: () => '# when started' },
  { id: 'when-timer', category: 'Events', kind: 'hat', label: 'when timer > {seconds} seconds', color: '#ffd400', fields: { seconds: { type: 'number', value: '1' } }, code: fields => `# when timer > ${Number(fields.seconds) || 0} seconds` },
  { id: 'broadcast', category: 'Events', label: 'broadcast {event}', color: '#ffd400', fields: { event: { type: 'text', value: 'my_event' } }, code: fields => `${codeIdent(fields.event || 'my_event')}.broadcast()` },
  { id: 'broadcast-wait', category: 'Events', label: 'broadcast {event} and wait', color: '#ffd400', fields: { event: { type: 'text', value: 'my_event' } }, code: fields => `${codeIdent(fields.event || 'my_event')}.broadcast_and_wait()` },
  { id: 'wait', category: 'Events', label: 'wait {seconds} seconds', color: '#ffd400', fields: { seconds: { type: 'number', value: '1' } }, code: fields => `wait(${codeNumber(fields.seconds)}, SECONDS)` },
  { id: 'drive', category: 'Drivetrain', label: 'drive {direction}', color: '#3b82f6', fields: { direction: { type: 'select', value: 'forward', options: ['forward', 'reverse'] } }, code: fields => `drivetrain.drive(${codeEnum(fields.direction || 'forward')})` },
  { id: 'drive-for', category: 'Drivetrain', label: 'drive {direction} for {amount} mm', color: '#3b82f6', fields: { direction: { type: 'select', value: 'forward', options: ['forward', 'reverse'] }, amount: { type: 'number', value: '200' } }, code: fields => `drivetrain.drive_for(${codeEnum(fields.direction || 'forward')}, ${codeNumber(fields.amount)}, MM)` },
  { id: 'turn', category: 'Drivetrain', label: 'turn {direction}', color: '#3b82f6', fields: { direction: { type: 'select', value: 'right', options: ['right', 'left'] } }, code: fields => `drivetrain.turn(${codeEnum(fields.direction || 'right')})` },
  { id: 'turn-for', category: 'Drivetrain', label: 'turn {direction} for {degrees} degrees', color: '#3b82f6', fields: { direction: { type: 'select', value: 'right', options: ['right', 'left'] }, degrees: { type: 'number', value: '90' } }, code: fields => `drivetrain.turn_for(${codeEnum(fields.direction || 'right')}, ${codeNumber(fields.degrees)}, DEGREES)` },
  { id: 'turn-heading', category: 'Drivetrain', label: 'turn to heading {degrees} degrees', color: '#3b82f6', fields: { degrees: { type: 'number', value: '90' } }, code: fields => `drivetrain.turn_to_heading(${Number(fields.degrees) || 0}, DEGREES)` },
  { id: 'turn-rotation', category: 'Drivetrain', label: 'turn to rotation {degrees} degrees', color: '#3b82f6', fields: { degrees: { type: 'number', value: '90' } }, code: fields => `drivetrain.turn_to_rotation(${Number(fields.degrees) || 0}, DEGREES)` },
  { id: 'stop-driving', category: 'Drivetrain', label: 'stop driving', color: '#3b82f6', code: () => 'drivetrain.stop()' },
  { id: 'set-drive-velocity', category: 'Drivetrain', label: 'set drive speed to {speed} percent', color: '#3b82f6', fields: { speed: { type: 'number', value: '50' } }, code: fields => `drivetrain.set_drive_velocity(${codeNumber(fields.speed)}, PERCENT)` },
  { id: 'set-turn-velocity', category: 'Drivetrain', label: 'set turn speed to {speed} percent', color: '#3b82f6', fields: { speed: { type: 'number', value: '50' } }, code: fields => `drivetrain.set_turn_velocity(${Number(fields.speed) || 0}, PERCENT)` },
  { id: 'set-drive-stopping', category: 'Drivetrain', label: 'set drive stopping to {mode}', color: '#3b82f6', fields: { mode: { type: 'select', value: 'brake', options: ['coast', 'brake', 'hold'] } }, code: fields => `drivetrain.set_stopping(${codeEnum(fields.mode || 'brake')})` },
  { id: 'set-drive-timeout', category: 'Drivetrain', label: 'set drive timeout to {seconds} seconds', color: '#3b82f6', fields: { seconds: { type: 'number', value: '1' } }, code: fields => `drivetrain.set_timeout(${Number(fields.seconds) || 0}, SECONDS)` },
  { id: 'drive-heading-value', category: 'Drivetrain', kind: 'reporter', label: 'drive heading in degrees', color: '#3b82f6', code: () => 'drive_heading = drivetrain.heading()' },
  { id: 'drive-moving', category: 'Drivetrain', kind: 'boolean', label: 'drive is moving?', color: '#3b82f6', code: () => 'drive_is_moving = drivetrain.is_moving()' },
  { id: 'spin-motor', category: 'Motion', label: 'spin motor on {port} {direction}', color: '#8b5cf6', fields: { port: { type: 'select', value: 'PORT1', options: portOptions }, direction: { type: 'select', value: 'forward', options: ['forward', 'reverse'] } }, code: fields => `motor_${String(fields.port || 'PORT1').toLowerCase()} = Motor(Ports.${fields.port || 'PORT1'})\nmotor_${String(fields.port || 'PORT1').toLowerCase()}.spin(${codeEnum(fields.direction || 'forward')})` },
  { id: 'motor-spin-for', category: 'Motion', label: 'spin motor {device} {direction} for {amount} degrees', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' }, direction: { type: 'select', value: 'forward', options: ['forward', 'reverse'] }, amount: { type: 'number', value: '90' } }, code: fields => `${codeDevice(fields)}.spin_for(${codeEnum(fields.direction || 'forward')}, ${codeNumber(fields.amount)}, DEGREES)` },
  { id: 'motor-spin-to', category: 'Motion', label: 'spin motor {device} to position {amount} degrees', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' }, amount: { type: 'number', value: '90' } }, code: fields => `${codeDevice(fields)}.spin_to_position(${codeNumber(fields.amount)}, DEGREES)` },
  { id: 'motor-stop', category: 'Motion', label: 'stop motor {device}', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' } }, code: fields => `${codeDevice(fields)}.stop()` },
  { id: 'motor-set-position', category: 'Motion', label: 'set motor {device} position to {amount} degrees', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' }, amount: { type: 'number', value: '0' } }, code: fields => `${codeDevice(fields)}.set_position(${codeNumber(fields.amount)}, DEGREES)` },
  { id: 'motor-set-velocity', category: 'Motion', label: 'set motor {device} speed to {amount} percent', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' }, amount: { type: 'number', value: '50' } }, code: fields => `${codeDevice(fields)}.set_velocity(${codeNumber(fields.amount)}, PERCENT)` },
  { id: 'motor-set-stopping', category: 'Motion', label: 'set motor {device} stopping to {mode}', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' }, mode: { type: 'select', value: 'brake', options: ['coast', 'brake', 'hold'] } }, code: fields => `${codeDevice(fields)}.set_stopping(${codeEnum(fields.mode || 'brake')})` },
  { id: 'motor-set-torque', category: 'Motion', label: 'set motor {device} max torque to {amount} percent', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' }, amount: { type: 'number', value: '50' } }, code: fields => `${codeDevice(fields)}.set_max_torque(${codeNumber(fields.amount)}, PERCENT)` },
  { id: 'motor-position', category: 'Motion', kind: 'reporter', label: 'motor {device} position in degrees', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' } }, code: fields => `${codeDevice(fields)}_position = ${codeDevice(fields)}.position(DEGREES)` },
  { id: 'motor-spinning', category: 'Motion', kind: 'boolean', label: 'motor {device} is spinning?', color: '#8b5cf6', fields: { device: { type: 'text', value: 'Motor1' } }, code: fields => `${codeDevice(fields)}_is_spinning = ${codeDevice(fields)}.is_spinning()` },
  { id: 'play-sound', category: 'Sound', label: 'play sound {sound}', color: '#e879f9', fields: { sound: { type: 'select', value: 'TADA', options: ['TADA', 'SIREN', 'WRONG_WAY', 'FILLUP', 'HEADLIGHTS_ON'] } }, code: fields => `brain.play_sound(SoundType.${fields.sound || 'TADA'})` },
  { id: 'play-note', category: 'Sound', label: 'play note {note} for {duration} ms', color: '#e879f9', fields: { note: { type: 'number', value: '60' }, duration: { type: 'number', value: '500' } }, code: fields => `brain.play_note(${Number(fields.note) || 60}, 0, ${Number(fields.duration) || 500})` },
  { id: 'screen', category: 'Screen', label: 'brain screen says {text}', color: '#22a06b', fields: { text: { type: 'text', value: 'Ready' } }, code: fields => `brain.screen.print(${JSON.stringify(fields.text || '')})` },
  { id: 'screen-next-row', category: 'Screen', label: 'set cursor to next row on screen', color: '#22a06b', code: () => 'brain.screen.next_row()' },
  { id: 'screen-clear-row', category: 'Screen', label: 'clear row {row} on screen', color: '#22a06b', fields: { row: { type: 'number', value: '1' } }, code: fields => `brain.screen.clear_row(${Number(fields.row) || 1})` },
  { id: 'screen-clear', category: 'Screen', label: 'clear screen', color: '#22a06b', code: () => 'brain.screen.clear_screen()' },
  { id: 'screen-cursor', category: 'Screen', label: 'set cursor to row {row} column {column}', color: '#22a06b', fields: { row: { type: 'number', value: '1' }, column: { type: 'number', value: '1' } }, code: fields => `brain.screen.set_cursor(${Number(fields.row) || 1}, ${Number(fields.column) || 1})` },
  { id: 'draw-line', category: 'Screen', label: 'draw line x1 {x1} y1 {y1} x2 {x2} y2 {y2}', color: '#22a06b', fields: { x1: { type: 'number', value: '0' }, y1: { type: 'number', value: '0' }, x2: { type: 'number', value: '10' }, y2: { type: 'number', value: '10' } }, code: fields => `brain.screen.draw_line(${Number(fields.x1) || 0}, ${Number(fields.y1) || 0}, ${Number(fields.x2) || 0}, ${Number(fields.y2) || 0})` },
  { id: 'draw-rectangle', category: 'Screen', label: 'draw rectangle x {x} y {y} w {w} h {h}', color: '#22a06b', fields: { x: { type: 'number', value: '0' }, y: { type: 'number', value: '0' }, w: { type: 'number', value: '10' }, h: { type: 'number', value: '10' } }, code: fields => `brain.screen.draw_rectangle(${Number(fields.x) || 0}, ${Number(fields.y) || 0}, ${Number(fields.w) || 0}, ${Number(fields.h) || 0})` },
  { id: 'draw-circle', category: 'Screen', label: 'draw circle x {x} y {y} radius {radius}', color: '#22a06b', fields: { x: { type: 'number', value: '0' }, y: { type: 'number', value: '0' }, radius: { type: 'number', value: '10' } }, code: fields => `brain.screen.draw_circle(${Number(fields.x) || 0}, ${Number(fields.y) || 0}, ${Number(fields.radius) || 0})` },
  { id: 'console-print', category: 'Console', label: 'print {text} on console', color: '#14b8a6', fields: { text: { type: 'text', value: 'VEXcode' } }, code: fields => `print(${JSON.stringify(fields.text || '')}, end="")` },
  { id: 'print', category: 'Console', label: 'print line {text}', color: '#14b8a6', fields: { text: { type: 'text', value: 'Hello Build Lab!' } }, code: fields => `print(${JSON.stringify(fields.text || '')})` },
  { id: 'console-next-row', category: 'Console', label: 'set cursor to next row on console', color: '#14b8a6', code: () => 'print()' },
  { id: 'console-clear', category: 'Console', label: 'clear all rows on console', color: '#14b8a6', code: () => 'print("\\033[2J")' },
  { id: 'controller-button', category: 'Controller', kind: 'boolean', label: 'controller button {button} pressed?', color: '#f97316', fields: { button: { type: 'select', value: 'E', options: ['E', 'F', 'LUp', 'LDown', 'RUp', 'RDown'] } }, code: fields => `controller_${fields.button || 'E'}_pressed = controller.button${fields.button || 'E'}.pressing()` },
  { id: 'controller-axis', category: 'Controller', kind: 'reporter', label: 'controller axis {axis} position', color: '#f97316', fields: { axis: { type: 'select', value: 'A', options: ['A', 'B', 'C', 'D'] } }, code: fields => `controller_axis_${fields.axis || 'A'} = controller.axis${fields.axis || 'A'}.position()` },
  { id: 'controller-disable', category: 'Controller', label: 'controller {mode}', color: '#f97316', fields: { mode: { type: 'select', value: 'enabled', options: ['enabled', 'disabled'] } }, code: fields => `remote_control_code_enabled = ${fields.mode !== 'disabled' ? 'True' : 'False'}` },
  { id: 'repeat', category: 'Control', kind: 'control', label: 'repeat {times} times', color: '#ef7d22', fields: { times: { type: 'number', value: '3' } }, code: fields => `for repeat_count in range(${Math.max(0, Math.floor(Number(fields.times) || 0))}):\n    # add repeated actions here\n    wait(0.02, SECONDS)` },
  { id: 'forever', category: 'Control', kind: 'control', label: 'forever', color: '#ef7d22', code: () => 'while True:\n    # add repeated actions here\n    wait(0.02, SECONDS)' },
  { id: 'if-then', category: 'Logic', kind: 'control', label: 'if {condition} then', color: '#ef7d22', fields: { condition: { type: 'text', value: 'True' } }, code: fields => `if ${fields.condition || 'True'}:\n    # add actions here` },
  { id: 'if-else', category: 'Logic', kind: 'control', label: 'if {condition} then else', color: '#ef7d22', fields: { condition: { type: 'text', value: 'True' } }, code: fields => `if ${fields.condition || 'True'}:\n    # add actions here\nelse:\n    # add other actions here` },
  { id: 'wait-until', category: 'Logic', kind: 'control', label: 'wait until {condition}', color: '#ef7d22', fields: { condition: { type: 'text', value: 'True' } }, code: fields => `while not (${fields.condition || 'True'}):\n    wait(20, MSEC)` },
  { id: 'repeat-until', category: 'Logic', kind: 'control', label: 'repeat until {condition}', color: '#ef7d22', fields: { condition: { type: 'text', value: 'False' } }, code: fields => `while not (${fields.condition || 'False'}):\n    # add repeated actions here\n    wait(0.02, SECONDS)` },
  { id: 'while', category: 'Logic', kind: 'control', label: 'while {condition}', color: '#ef7d22', fields: { condition: { type: 'text', value: 'True' } }, code: fields => `while ${fields.condition || 'True'}:\n    # add repeated actions here\n    wait(0.02, SECONDS)` },
  { id: 'break', category: 'Logic', label: 'break', color: '#ef7d22', code: () => 'break' },
  { id: 'stop-project', category: 'Logic', label: 'stop project', color: '#ef7d22', code: () => 'brain.program_stop()' },
  { id: 'timer-reset', category: 'Logic', label: 'reset timer', color: '#ef7d22', code: () => 'brain.timer.clear()' },
  { id: 'math-add', category: 'Logic', kind: 'reporter', paletteLabel: 'math expression left operator right', label: '{left} {operator} {right}', color: '#ef7d22', fields: { left: { type: 'number', value: '0' }, operator: { type: 'select', value: '+', options: ['+', '-', '*', '/'] }, right: { type: 'number', value: '0' } }, code: fields => `math_result = (${codeNumber(fields.left)} ${fields.operator || '+'} ${codeNumber(fields.right)})` },
  { id: 'compare', category: 'Logic', kind: 'boolean', paletteLabel: 'compare left operator right', label: '{left} {operator} {right}', color: '#ef7d22', fields: { left: { type: 'number', value: '0' }, operator: { type: 'select', value: '==', options: ['==', '!=', '<', '<=', '>', '>='] }, right: { type: 'number', value: '50' } }, code: fields => `comparison_result = (${fields.left || 0} ${fields.operator || '=='} ${fields.right || 0})` },
  { id: 'and-or', category: 'Logic', kind: 'boolean', label: '{left} {operator} {right}', paletteLabel: 'boolean and or', color: '#ef7d22', fields: { left: { type: 'text', value: 'True' }, operator: { type: 'select', value: 'and', options: ['and', 'or'] }, right: { type: 'text', value: 'False' } }, code: fields => `logic_result = (${fields.left || 'True'}) ${fields.operator || 'and'} (${fields.right || 'False'})` },
  { id: 'not', category: 'Logic', kind: 'boolean', label: 'not {condition}', color: '#ef7d22', fields: { condition: { type: 'text', value: 'False' } }, code: fields => `logic_result = not (${fields.condition || 'False'})` },
  { id: 'set-variable', category: 'Variables', label: 'set {variable} to {value}', color: '#ec4899', fields: { variable: { type: 'text', value: 'myVariable' }, value: { type: 'text', value: '1' } }, code: fields => `${String(fields.variable || 'myVariable').replace(/[^a-zA-Z0-9_]/g, '_')} = ${fields.value || '1'}` },
  { id: 'change-variable', category: 'Variables', label: 'change {variable} by {value}', color: '#ec4899', fields: { variable: { type: 'text', value: 'myVariable' }, value: { type: 'number', value: '1' } }, code: fields => `${String(fields.variable || 'myVariable').replace(/[^a-zA-Z0-9_]/g, '_')} = ${String(fields.variable || 'myVariable').replace(/[^a-zA-Z0-9_]/g, '_')} + ${Number(fields.value) || 0}` },
  { id: 'show-variable', category: 'Variables', kind: 'reporter', label: 'variable {variable}', color: '#ec4899', fields: { variable: { type: 'text', value: 'myVariable' } }, code: fields => `print(${codeIdent(fields.variable || 'myVariable')})` },
  { id: 'brain-button', category: 'Sensing', kind: 'boolean', label: 'brain {button} button pressed?', color: '#06b6d4', fields: { button: { type: 'select', value: 'left', options: ['left', 'check', 'right'] } }, code: fields => `brain_${fields.button || 'left'}_pressed = brain.button${String(fields.button || 'left')[0].toUpperCase()}${String(fields.button || 'left').slice(1)}.pressing()` },
  { id: 'battery-capacity', category: 'Sensing', kind: 'reporter', label: 'battery capacity in percent', color: '#06b6d4', code: () => 'battery_percent = brain.battery.capacity()' },
  { id: 'bumper-pressed', category: 'Sensing', kind: 'boolean', label: 'bumper {device} pressed?', color: '#06b6d4', fields: { device: { type: 'text', value: 'Bumper3' } }, code: fields => `${codeDevice(fields, 'Bumper3')}_pressed = ${codeDevice(fields, 'Bumper3')}.pressing()` },
  { id: 'touchled-color', category: 'Sensing', label: 'set touch LED {device} color to {color}', color: '#06b6d4', fields: { device: { type: 'text', value: 'TouchLED2' }, color: { type: 'select', value: 'red', options: ['none', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'white'] } }, code: fields => `${codeDevice(fields, 'TouchLED2')}.set_color(${JSON.stringify(fields.color || 'red')})` },
  { id: 'touchled-pressed', category: 'Sensing', kind: 'boolean', label: 'touch LED {device} pressed?', color: '#06b6d4', fields: { device: { type: 'text', value: 'TouchLED2' } }, code: fields => `${codeDevice(fields, 'TouchLED2')}_pressed = ${codeDevice(fields, 'TouchLED2')}.pressing()` },
  { id: 'distance-found', category: 'Sensing', kind: 'boolean', label: 'distance {device} found object?', color: '#06b6d4', fields: { device: { type: 'text', value: 'Distance7' } }, code: fields => `${codeDevice(fields, 'Distance7')}_found_object = ${codeDevice(fields, 'Distance7')}.is_object_detected()` },
  { id: 'distance-object-distance', category: 'Sensing', kind: 'reporter', label: 'distance {device} object distance in mm', color: '#06b6d4', fields: { device: { type: 'text', value: 'Distance7' } }, code: fields => `${codeDevice(fields, 'Distance7')}_distance_mm = ${codeDevice(fields, 'Distance7')}.object_distance(MM)` },
  { id: 'optical-light', category: 'Sensing', label: 'set optical {device} light {state}', color: '#06b6d4', fields: { device: { type: 'text', value: 'Optical10' }, state: { type: 'select', value: 'on', options: ['on', 'off'] } }, code: fields => `${codeDevice(fields, 'Optical10')}.set_light(${JSON.stringify(fields.state || 'on')})` },
  { id: 'optical-hue', category: 'Sensing', kind: 'reporter', label: 'optical {device} hue in degrees', color: '#06b6d4', fields: { device: { type: 'text', value: 'Optical10' } }, code: fields => `${codeDevice(fields, 'Optical10')}_hue = ${codeDevice(fields, 'Optical10')}.hue()` },
  { id: 'optical-brightness', category: 'Sensing', kind: 'reporter', label: 'optical {device} brightness percent', color: '#06b6d4', fields: { device: { type: 'text', value: 'Optical10' } }, code: fields => `${codeDevice(fields, 'Optical10')}_brightness = ${codeDevice(fields, 'Optical10')}.brightness()` },
  { id: 'gyro-calibrate', category: 'Inertial', label: 'calibrate gyro {device} for {seconds} seconds', color: '#0ea5e9', fields: { device: { type: 'text', value: 'Gyro5' }, seconds: { type: 'number', value: '2' } }, code: fields => `${codeDevice(fields, 'Gyro5')}.calibrate(${Number(fields.seconds) || 2})` },
  { id: 'inertial-heading', category: 'Inertial', kind: 'reporter', label: 'inertial {device} heading in degrees', color: '#0ea5e9', fields: { device: { type: 'text', value: 'BrainInertial' } }, code: fields => `${codeDevice(fields, 'BrainInertial')}_heading = ${codeDevice(fields, 'BrainInertial')}.heading(DEGREES)` },
  { id: 'inertial-rotation', category: 'Inertial', kind: 'reporter', label: 'inertial {device} rotation in degrees', color: '#0ea5e9', fields: { device: { type: 'text', value: 'BrainInertial' } }, code: fields => `${codeDevice(fields, 'BrainInertial')}_rotation = ${codeDevice(fields, 'BrainInertial')}.rotation(DEGREES)` },
  { id: 'inertial-set-heading', category: 'Inertial', label: 'set inertial {device} heading to {degrees}', color: '#0ea5e9', fields: { device: { type: 'text', value: 'BrainInertial' }, degrees: { type: 'number', value: '0' } }, code: fields => `${codeDevice(fields, 'BrainInertial')}.set_heading(${Number(fields.degrees) || 0}, DEGREES)` },
  { id: 'comment', category: 'Notes', label: 'comment {text}', color: '#6b7280', fields: { text: { type: 'text', value: 'Describe this step' } }, code: fields => `# ${String(fields.text || '').replace(/\n/g, ' ')}` },
]
const CODE_CATEGORIES = ['Events', 'Drivetrain', 'Motion', 'Sound', 'Screen', 'Console', 'Controller', 'Control', 'Logic', 'Variables', 'Sensing', 'Inertial', 'Notes']
const CODE_DEVICE_TYPES = [
  { type: 'Motor', ports: 1, className: 'motor' },
  { type: 'Motor Group', ports: 2, className: 'motor_group' },
  { type: 'Bumper', ports: 1, className: 'bumper' },
  { type: 'Touch LED', ports: 1, className: 'touchled' },
  { type: 'Distance', ports: 1, className: 'distance' },
  { type: 'Optical', ports: 1, className: 'optical' },
  { type: 'Gyro', ports: 1, className: 'gyro' },
]
const codeStorageKey = username => `vex-build-code-projects:${username || 'guest'}`
const codeDefaults = block => Object.fromEntries(Object.entries(block.fields || {}).map(([key, field]) => [key, field.value]))
const newCodeProject = (name = 'Untitled Program') => ({ id: newId(), name, blocks: [{ id: newId(), blockId: 'when-started', fields: {} }], devices: [], updatedAt: Date.now() })
const codeDeviceName = (device, index = 0) => `${device.type.replace(/\s+/g, '')}${device.ports?.[0] ?? index + 1}`
const codeDeviceLine = (device, index) => {
  const name = codeIdent(device.name?.trim() || codeDeviceName(device, index))
  const ports = device.ports?.filter(Boolean) ?? []
  if (device.type === 'Motor') return `${name} = Motor(Ports.PORT${ports[0] || 1}, ${device.reversed?.[0] ? 'True' : 'False'})`
  if (device.type === 'Motor Group') {
    const first = `${name}_a = Motor(Ports.PORT${ports[0] || 1}, ${device.reversed?.[0] ? 'True' : 'False'})`
    const second = `${name}_b = Motor(Ports.PORT${ports[1] || 2}, ${device.reversed?.[1] ? 'True' : 'False'})`
    return `${first}\n${second}\n${name} = MotorGroup(${name}_a, ${name}_b)`
  }
  const classes = { Bumper: 'Bumper', 'Touch LED': 'Touchled', Distance: 'Distance', Optical: 'Optical', Gyro: 'Gyro' }
  return `${name} = ${classes[device.type] || device.type}(Ports.PORT${ports[0] || 1})`
}
const parseIqCodeProject = (text, fallbackName) => {
  const cleanName = fallbackName.replace(/\.(iqpython|iqblocks|py|json)$/i, '') || 'Imported Program'
  try {
    const parsed = JSON.parse(text)
    if (parsed && Array.isArray(parsed.blocks)) {
      return {
        ...newCodeProject(parsed.name || cleanName),
        blocks: parsed.blocks.map(item => ({ id: item.id || newId(), blockId: item.blockId || item.id || 'comment', fields: item.fields || {} })).filter(item => CODE_BLOCKS.some(block => block.id === item.blockId)),
        devices: Array.isArray(parsed.devices) ? parsed.devices : [],
      }
    }
  } catch {}
  return { ...newCodeProject(cleanName), blocks: [{ id: newId(), blockId: 'comment', fields: { text: 'Imported code below. Edit it in the generated Python panel after download if needed.' } }, ...String(text).split('\n').filter(line => line.trim()).slice(0, 40).map(line => ({ id: newId(), blockId: 'comment', fields: { text: line.trim().slice(0, 90) } }))] }
}
const codePython = project => {
  const deviceLines = (project.devices || []).map(codeDeviceLine).filter(Boolean)
  const lines = ['# VEX IQ Python generated by Build Lab', 'from vex import *', '', 'brain = Brain()', 'controller = Controller()', 'drivetrain = SmartDrive()', ...deviceLines, '']
  for (const item of project.blocks) {
    const block = CODE_BLOCKS.find(candidate => candidate.id === item.blockId)
    if (!block) continue
    lines.push(block.code(item.fields || {}), '')
  }
  return lines.join('\n').trim() + '\n'
}


export { codePython };
