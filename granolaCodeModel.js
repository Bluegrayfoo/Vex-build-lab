// Adapted from the user-owned GranolaCode editor.
const BLOCK_COLORS = {
  Drivetrain: "#6cabf3",
  Motion: "#a9bdf3",
  Sound: "#cf8ed0",
  Screen: "#b892ed",
  Controller: "#6fc7cf",
  Sensing: "#68c7cf",
  Inertial: "#72c9cf",
  Console: "#aaa8f5",
  Logic: "#f8b32a",
  Operators: "#48d262",
  Variables: "#f2a474",
  Switch: "#54d19b",
  Events: "#ffd10a",
  Comments: "#c8c8c8",
};

const blockText = (value) => ({ type: "text", value });
const blockInput = (key, value, inputMode = "text") => ({
  key,
  type: "input",
  value,
  inputMode,
});
const blockSelect = (key, value, options) => ({
  key,
  type: "select",
  value,
  options,
});
const blockSocket = (key, value) => ({ key, type: "socket", value });
const blockArrow = (value = "closed") => ({ type: "arrow", value });
const blockArgument = (key, label, shape = "reporter") => ({
  key,
  type: "argument",
  label,
  shape,
});

const EXPANDABLE_WAIT_BLOCK_IDS = new Set([
  "drive-for",
  "turn-for",
  "turn-heading",
  "turn-rotation",
  "motor-spin-for",
  "motor-spin-to",
]);

const BLOCK_LIBRARY = [
  {
    id: "when-started",
    name: "when started",
    category: "Logic",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [blockText("when started")],
    python: "# when started",
  },
  {
    id: "when-timer",
    name: "when timer > 1 seconds",
    category: "Logic",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [
      blockText("when timer >"),
      blockInput("seconds", "1", "numeric"),
      blockText("seconds"),
    ],
    python: "# when timer event",
  },
  {
    id: "broadcast",
    name: "broadcast my_event",
    category: "Logic",
    color: BLOCK_COLORS.Events,
    shape: "stack",
    parts: [
      blockText("broadcast"),
      blockSelect("event", "my_event", ["my_event", "start", "done"]),
    ],
    codeTemplate: "{raw:event}.broadcast()",
  },
  {
    id: "broadcast-wait",
    name: "broadcast my_event and wait",
    category: "Logic",
    color: BLOCK_COLORS.Events,
    shape: "stack",
    parts: [
      blockText("broadcast"),
      blockSelect("event", "my_event", ["my_event", "start", "done"]),
      blockText("and wait"),
    ],
    codeTemplate: "{raw:event}.broadcast_and_wait()",
  },
  {
    id: "when-receive",
    name: "when I receive my_event",
    category: "Logic",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [
      blockText("when I receive"),
      blockSelect("event", "my_event", ["my_event", "start", "done"]),
    ],
    python: "# when I receive event",
  },
  {
    id: "drive",
    name: "drive forward",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [blockText("drive"), blockSelect("direction", "forward", ["forward", "reverse"])],
    codeTemplate: "drivetrain.drive({const:direction})",
  },
  {
    id: "drive-for",
    name: "drive forward for 200 mm",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("drive"),
      blockSelect("direction", "forward", ["forward", "reverse"]),
      blockText("for"),
      blockInput("amount", "200", "numeric"),
      blockSelect("unit", "mm", ["mm", "inches"]),
      blockArrow(),
    ],
    codeTemplate: "drivetrain.drive_for({const:direction}, {raw:amount}, {const:unit})",
  },
  {
    id: "turn",
    name: "turn right",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [blockText("turn"), blockSelect("direction", "right", ["right", "left"])],
    codeTemplate: "drivetrain.turn({const:direction})",
  },
  {
    id: "turn-for",
    name: "turn right for 90 degrees",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("turn"),
      blockSelect("direction", "right", ["right", "left"]),
      blockText("for"),
      blockInput("degrees", "90", "numeric"),
      blockText("degrees"),
      blockArrow(),
    ],
    codeTemplate: "drivetrain.turn_for({const:direction}, {raw:degrees}, DEGREES)",
  },
  {
    id: "turn-heading",
    name: "turn to heading 90 degrees",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("turn to heading"),
      blockInput("degrees", "90", "numeric"),
      blockText("degrees"),
      blockArrow(),
    ],
    codeTemplate: "drivetrain.turn_to_heading({raw:degrees}, DEGREES)",
  },
  {
    id: "turn-rotation",
    name: "turn to rotation 90 degrees",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("turn to rotation"),
      blockInput("degrees", "90", "numeric"),
      blockText("degrees"),
      blockArrow(),
    ],
    codeTemplate: "drivetrain.turn_to_rotation({raw:degrees}, DEGREES)",
  },
  {
    id: "stop-driving",
    name: "stop driving",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [blockText("stop driving")],
    codeTemplate: "drivetrain.stop()",
  },
  {
    id: "set-drive-velocity",
    name: "set drive velocity to 50 %",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("set drive velocity to"),
      blockInput("velocity", "50", "numeric"),
      blockSelect("unit", "%", ["%", "rpm", "dps"]),
    ],
    codeTemplate: "drivetrain.set_drive_velocity({raw:velocity}, {const:unit})",
  },
  {
    id: "set-turn-velocity",
    name: "set turn velocity to 50 %",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("set turn velocity to"),
      blockInput("velocity", "50", "numeric"),
      blockSelect("unit", "%", ["%", "rpm", "dps"]),
    ],
    codeTemplate: "drivetrain.set_turn_velocity({raw:velocity}, {const:unit})",
  },
  {
    id: "set-drive-stopping",
    name: "set drive stopping to brake",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [blockText("set drive stopping to"), blockSelect("mode", "brake", ["brake", "coast", "hold"])],
    codeTemplate: "drivetrain.set_stopping({const:mode})",
  },
  {
    id: "set-drive-timeout",
    name: "set drive timeout to 1 seconds",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("set drive timeout to"),
      blockInput("seconds", "1", "numeric"),
      blockText("seconds"),
    ],
    codeTemplate: "drivetrain.set_timeout({raw:seconds}, SECONDS)",
  },
  {
    id: "set-drive-heading",
    name: "set drive heading to 0 degrees",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("set drive heading to"),
      blockInput("degrees", "0", "numeric"),
      blockText("degrees"),
    ],
    codeTemplate: "drivetrain.set_heading({raw:degrees}, DEGREES)",
  },
  {
    id: "set-drive-rotation",
    name: "set drive rotation to 0 degrees",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "stack",
    parts: [
      blockText("set drive rotation to"),
      blockInput("degrees", "0", "numeric"),
      blockText("degrees"),
    ],
    codeTemplate: "drivetrain.set_rotation({raw:degrees}, DEGREES)",
  },
  {
    id: "drive-done",
    name: "drive is done?",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "boolean",
    parts: [blockText("drive is done?")],
    exprTemplate: "drivetrain.is_done()",
  },
  {
    id: "drive-moving",
    name: "drive is moving?",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "boolean",
    parts: [blockText("drive is moving?")],
    exprTemplate: "drivetrain.is_moving()",
  },
  {
    id: "drive-heading-value",
    name: "drive heading in degrees",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "reporter",
    parts: [blockText("drive heading in degrees")],
    exprTemplate: "drivetrain.heading()",
  },
  {
    id: "drive-rotation-value",
    name: "drive rotation in degrees",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "reporter",
    parts: [blockText("drive rotation in degrees")],
    exprTemplate: "drivetrain.rotation()",
  },
  {
    id: "drive-velocity-value",
    name: "drive velocity in %",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "reporter",
    parts: [blockText("drive velocity in"), blockSelect("unit", "%", ["%", "rpm", "dps"])],
    exprTemplate: "drivetrain.velocity({const:unit})",
  },
  {
    id: "drive-current-value",
    name: "drive current in amps",
    category: "Drivetrain",
    color: BLOCK_COLORS.Drivetrain,
    shape: "reporter",
    parts: [blockText("drive current in"), blockSelect("unit", "amps", ["amps", "%"])],
    exprTemplate: "drivetrain.current({const:unit})",
  },
  {
    id: "motor-spin",
    name: "spin MotorGroup1 forward",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "stack",
    parts: [
      blockText("spin"),
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockSelect("direction", "forward", ["forward", "reverse"]),
    ],
    codeTemplate: "{device:device}.spin({const:direction})",
  },
  {
    id: "motor-spin-for",
    name: "spin MotorGroup1 forward for 90 degrees",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "stack",
    parts: [
      blockText("spin"),
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockSelect("direction", "forward", ["forward", "reverse"]),
      blockText("for"),
      blockInput("amount", "90", "numeric"),
      blockSelect("unit", "degrees", ["degrees", "turns"]),
      blockArrow(),
    ],
    codeTemplate: "{device:device}.spin_for({const:direction}, {raw:amount}, {const:unit})",
  },
  {
    id: "motor-spin-to",
    name: "spin MotorGroup1 to position 90 degrees",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "stack",
    parts: [
      blockText("spin"),
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockText("to position"),
      blockInput("amount", "90", "numeric"),
      blockSelect("unit", "degrees", ["degrees", "turns"]),
      blockArrow(),
    ],
    codeTemplate: "{device:device}.spin_to_position({raw:amount}, {const:unit})",
  },
  {
    id: "motor-stop",
    name: "stop MotorGroup1",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "stack",
    parts: [blockText("stop"), blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"])],
    codeTemplate: "{device:device}.stop()",
  },
  {
    id: "motor-set-position",
    name: "set MotorGroup1 position to 0 degrees",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockText("position to"),
      blockInput("amount", "0", "numeric"),
      blockSelect("unit", "degrees", ["degrees", "turns"]),
    ],
    codeTemplate: "{device:device}.set_position({raw:amount}, {const:unit})",
  },
  {
    id: "motor-set-velocity",
    name: "set MotorGroup1 velocity to 50 %",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockText("velocity to"),
      blockInput("amount", "50", "numeric"),
      blockSelect("unit", "%", ["%", "rpm", "dps"]),
    ],
    codeTemplate: "{device:device}.set_velocity({raw:amount}, {const:unit})",
  },
  {
    id: "motor-set-stopping",
    name: "set MotorGroup1 stopping to brake",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockText("stopping to"),
      blockSelect("mode", "brake", ["brake", "coast", "hold"]),
    ],
    codeTemplate: "{device:device}.set_stopping({const:mode})",
  },
  {
    id: "motor-set-torque",
    name: "set MotorGroup1 max torque to 50 %",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockText("max torque to"),
      blockInput("amount", "50", "numeric"),
      blockText("%"),
    ],
    codeTemplate: "{device:device}.set_max_torque({raw:amount}, PERCENT)",
  },
  {
    id: "motor-done",
    name: "MotorGroup1 is done?",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "boolean",
    parts: [blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]), blockText("is done?")],
    exprTemplate: "{device:device}.is_done()",
  },
  {
    id: "motor-position-value",
    name: "MotorGroup1 position in degrees",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "reporter",
    parts: [
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockText("position in"),
      blockSelect("unit", "degrees", ["degrees", "turns"]),
    ],
    exprTemplate: "{device:device}.position({const:unit})",
  },
  {
    id: "motor-spinning",
    name: "MotorGroup1 is spinning?",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "boolean",
    parts: [blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]), blockText("is spinning?")],
    exprTemplate: "{device:device}.is_spinning()",
  },
  {
    id: "motor-velocity-value",
    name: "MotorGroup1 velocity in %",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "reporter",
    parts: [
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockText("velocity in"),
      blockSelect("unit", "%", ["%", "rpm", "dps"]),
    ],
    exprTemplate: "{device:device}.velocity({const:unit})",
  },
  {
    id: "motor-current-value",
    name: "MotorGroup1 current in amps",
    category: "Motion",
    color: BLOCK_COLORS.Motion,
    shape: "reporter",
    parts: [
      blockSelect("device", "MotorGroup1", ["MotorGroup1", "Motor8"]),
      blockText("current in"),
      blockSelect("unit", "amps", ["amps", "%"]),
    ],
    exprTemplate: "{device:device}.current({const:unit})",
  },
  {
    id: "test-print",
    name: "play sound",
    category: "Sound",
    color: BLOCK_COLORS.Sound,
    shape: "stack",
    parts: [
      blockText("play sound"),
      blockSelect("sound", "siren", ["siren", "tada", "wrong way"]),
    ],
    codeTemplate: "brain.play_sound(SoundType.{soundConst:sound})",
  },
  {
    id: "play-note",
    name: "play note C half",
    category: "Sound",
    color: BLOCK_COLORS.Sound,
    shape: "stack",
    parts: [
      blockText("play note"),
      blockSelect("note", "C", ["C", "D", "E", "F", "G", "A", "B"]),
      blockSelect("duration", "half", ["whole", "half", "quarter", "eighth"]),
    ],
    codeTemplate: "brain.play_note(4, {noteNumber:note}, {noteMs:duration})",
  },
  {
    id: "screen-print",
    name: "print VEXcode on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("print"),
      blockInput("text", "VEXcode"),
      blockText("on screen"),
      blockArrow(),
    ],
    codeTemplate: "brain.screen.print({json:text})",
  },
  {
    id: "screen-print-next-row",
    name: "print VEXcode on screen and set cursor to next row",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    hiddenFromPalette: true,
    parts: [
      blockText("print"),
      blockInput("text", "VEXcode"),
      blockText("on screen"),
      blockArrow("open"),
      blockText("and set cursor to next row"),
    ],
    codeTemplate: "brain.screen.print({json:text})\nbrain.screen.next_row()",
  },
  {
    id: "set-cursor",
    name: "set cursor to row 1 column 1 on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("set cursor to row"),
      blockInput("row", "1", "numeric"),
      blockText("column"),
      blockInput("column", "1", "numeric"),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.set_cursor({raw:row}, {raw:column})",
  },
  {
    id: "next-row",
    name: "set cursor to next row on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [blockText("set cursor to next row on screen")],
    codeTemplate: "brain.screen.next_row()",
  },
  {
    id: "clear-row",
    name: "clear row 1 on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("clear row"),
      blockInput("row", "1", "numeric"),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.clear_row({raw:row})",
  },
  {
    id: "cursor-column",
    name: "cursor column",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "reporter",
    parts: [blockText("cursor column")],
    exprTemplate: "brain.screen.column()",
  },
  {
    id: "cursor-row",
    name: "cursor row",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "reporter",
    parts: [blockText("cursor row")],
    exprTemplate: "brain.screen.row()",
  },
  {
    id: "clear-screen",
    name: "clear screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [blockText("clear screen")],
    codeTemplate: "brain.screen.clear_screen()",
  },
  {
    id: "set-font",
    name: "set font to monospace medium on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("set font to"),
      blockSelect("font", "monospaced", ["monospaced", "prop", "serif"]),
      blockSelect("size", "medium", ["small", "medium", "large"]),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.set_font({fontConst:font:size})",
  },
  {
    id: "draw-line",
    name: "draw line 0 0 10 10 on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("draw line"),
      blockInput("x1", "0", "numeric"),
      blockInput("y1", "0", "numeric"),
      blockInput("x2", "10", "numeric"),
      blockInput("y2", "10", "numeric"),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.draw_line({raw:x1}, {raw:y1}, {raw:x2}, {raw:y2})",
  },
  {
    id: "draw-pixel",
    name: "draw pixel 0 0 on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("draw pixel"),
      blockInput("x", "0", "numeric"),
      blockInput("y", "0", "numeric"),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.draw_pixel({raw:x}, {raw:y})",
  },
  {
    id: "draw-rectangle",
    name: "draw rectangle 0 0 10 10 on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("draw rectangle"),
      blockInput("x", "0", "numeric"),
      blockInput("y", "0", "numeric"),
      blockInput("w", "10", "numeric"),
      blockInput("h", "10", "numeric"),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.draw_rectangle({raw:x}, {raw:y}, {raw:w}, {raw:h})",
  },
  {
    id: "draw-circle",
    name: "draw circle 0 0 10 on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("draw circle"),
      blockInput("x", "0", "numeric"),
      blockInput("y", "0", "numeric"),
      blockInput("radius", "10", "numeric"),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.draw_circle({raw:x}, {raw:y}, {raw:radius})",
  },
  {
    id: "set-print-precision",
    name: "set print precision to 0.1 on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("set print precision to"),
      blockSelect("precision", "0.1", ["1", "0.1", "0.01"]),
      blockText("on screen"),
    ],
    codeTemplate: "screen_precision = {precisionValue:precision}",
  },
  {
    id: "set-pen-width",
    name: "set pen width to 10 on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("set pen width to"),
      blockInput("width", "10", "numeric"),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.set_pen_width({raw:width})",
  },
  {
    id: "set-pen-color",
    name: "set pen / font color to red on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("set pen / font color to"),
      blockSelect("color", "red", ["red", "green", "blue", "yellow", "purple", "orange"]),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.set_pen_color({const:color})",
  },
  {
    id: "set-fill-color",
    name: "set fill color to red on screen",
    category: "Screen",
    color: BLOCK_COLORS.Screen,
    shape: "stack",
    parts: [
      blockText("set fill color to"),
      blockSelect("color", "red", ["red", "green", "blue", "yellow", "purple", "orange"]),
      blockText("on screen"),
    ],
    codeTemplate: "brain.screen.set_fill_color({const:color})",
  },
  {
    id: "console-print",
    name: "print VEXcode on console",
    category: "Console",
    color: BLOCK_COLORS.Console,
    shape: "stack",
    parts: [blockText("print"), blockInput("text", "VEXcode"), blockText("on console"), blockArrow()],
    codeTemplate: "print({json:text}, end=\"\")",
  },
  {
    id: "console-next-row",
    name: "set cursor to next row on console",
    category: "Console",
    color: BLOCK_COLORS.Console,
    shape: "stack",
    parts: [blockText("set cursor to next row on console")],
    codeTemplate: "print()",
  },
  {
    id: "console-clear-rows",
    name: "clear all rows on console",
    category: "Console",
    color: BLOCK_COLORS.Console,
    shape: "stack",
    parts: [blockText("clear all rows on console")],
    codeTemplate: "print(\"\\033[2J\")",
  },
  {
    id: "console-print-precision",
    name: "set print precision to 0.1 on console",
    category: "Console",
    color: BLOCK_COLORS.Console,
    shape: "stack",
    parts: [
      blockText("set print precision to"),
      blockSelect("precision", "0.1", ["1", "0.1", "0.01"]),
      blockText("on console"),
    ],
    codeTemplate: "console_precision = {precisionValue:precision}",
  },
  {
    id: "console-pen-color",
    name: "set pen color to red on console",
    category: "Console",
    color: BLOCK_COLORS.Console,
    shape: "stack",
    parts: [
      blockText("set pen color to"),
      blockSelect("color", "red", ["red", "green", "blue", "yellow", "purple", "orange"]),
      blockText("on console"),
    ],
    codeTemplate: "print(\"\\033[{consoleColorCode:color}m\")",
  },
  {
    id: "controller-button",
    name: "Controller E pressed?",
    category: "Controller",
    color: BLOCK_COLORS.Controller,
    shape: "boolean",
    parts: [
      blockText("Controller"),
      blockSelect("button", "E ▲", ["E ▲", "E ▼", "F ▲", "F ▼", "L3", "R3"]),
      blockText("pressed?"),
    ],
    exprTemplate: "controller.button{controllerButton:button}.pressing()",
  },
  {
    id: "controller-axis",
    name: "Controller A position",
    category: "Controller",
    color: BLOCK_COLORS.Controller,
    shape: "reporter",
    parts: [blockText("Controller"), blockSelect("axis", "A", ["A", "B", "C", "D"]), blockText("position")],
    exprTemplate: "controller.axis{raw:axis}.position()",
  },
  {
    id: "controller-disable",
    name: "Controller Disable",
    category: "Controller",
    color: BLOCK_COLORS.Controller,
    shape: "stack",
    parts: [blockText("Controller"), blockSelect("mode", "Disable", ["Disable", "Enable"])],
    codeTemplate: "remote_control_code_enabled = {controllerEnabled:mode}",
  },
  {
    id: "when-controller-axis",
    name: "when Controller axis A is changed",
    category: "Controller",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [
      blockText("when Controller axis"),
      blockSelect("axis", "A", ["A", "B", "C", "D"]),
      blockText("is changed"),
    ],
  },
  {
    id: "when-controller-button",
    name: "when Controller button E pressed",
    category: "Controller",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [
      blockText("when Controller button"),
      blockSelect("button", "E ▲", ["E ▲", "E ▼", "F ▲", "F ▼", "L3", "R3"]),
      blockSelect("state", "pressed", ["pressed", "released"]),
    ],
  },
  {
    id: "if-then",
    name: "if then",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "c",
    parts: [
      blockText("if"),
      blockSocket("condition", "boolean"),
      blockText("then"),
    ],
    python: "if True:\n    pass",
  },
  {
    id: "wait-seconds",
    name: "wait 1 seconds",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "stack",
    parts: [
      blockText("wait"),
      blockInput("seconds", "1", "numeric"),
      blockText("seconds"),
    ],
    codeTemplate: "wait({raw:seconds}, SECONDS)",
  },
  {
    id: "wait-until",
    name: "wait until",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "stack",
    parts: [blockText("wait until"), blockSocket("condition", "boolean")],
    codeTemplate: "while not {condition}:\n    wait(20, MSEC)",
  },
  {
    id: "repeat",
    name: "repeat 10",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "c",
    controlType: "repeat",
    parts: [blockText("repeat"), blockInput("count", "10", "numeric")],
  },
  {
    id: "forever",
    name: "forever",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "c",
    controlType: "forever",
    parts: [blockText("forever")],
  },
  {
    id: "repeat-until",
    name: "repeat until",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "c",
    controlType: "repeatUntil",
    parts: [blockText("repeat until"), blockSocket("condition", "boolean")],
  },
  {
    id: "while",
    name: "while",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "c",
    controlType: "while",
    parts: [blockText("while"), blockSocket("condition", "boolean")],
  },
  {
    id: "break",
    name: "break",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "stack",
    parts: [blockText("break")],
    codeTemplate: "break",
  },
  {
    id: "stop-project",
    name: "stop project",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "stack",
    parts: [blockText("stop project")],
    codeTemplate: "brain.program_stop()",
  },
  {
    id: "if-else",
    name: "if then else",
    category: "Logic",
    color: BLOCK_COLORS.Logic,
    shape: "c",
    controlType: "ifElse",
    parts: [
      blockText("if"),
      blockSocket("condition", "boolean"),
      blockText("then"),
    ],
    python: "if False:\n    pass\nelse:\n    pass",
  },
  {
    id: "timer-reset",
    name: "reset timer",
    category: "Logic",
    color: BLOCK_COLORS.Sensing,
    shape: "stack",
    parts: [blockText("reset timer")],
    codeTemplate: "brain.timer.clear()",
  },
  {
    id: "timer-seconds",
    name: "timer in seconds",
    category: "Logic",
    color: BLOCK_COLORS.Sensing,
    shape: "reporter",
    parts: [blockText("timer in seconds")],
    exprTemplate: "brain.timer.time(SECONDS)",
  },
  {
    id: "math-add",
    name: "0 + 0",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [
      blockInput("left", "0", "numeric"),
      blockSelect("operator", "+", ["+", "-", "*", "/"]),
      blockInput("right", "0", "numeric"),
    ],
    exprTemplate: "({raw:left} {raw:operator} {raw:right})",
  },
  {
    id: "compare",
    name: "0 = 50",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "boolean",
    parts: [
      blockInput("left", "0", "numeric"),
      blockSelect("operator", "=", ["=", "≠", "<", "≤", ">", "≥"]),
      blockInput("right", "50", "numeric"),
    ],
    exprTemplate: "({raw:left} {pythonOperator:operator} {raw:right})",
  },
  {
    id: "and-or",
    name: "and",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "boolean",
    parts: [
      blockSocket("left", "boolean"),
      blockSelect("operator", "and", ["and", "or"]),
      blockSocket("right", "boolean"),
    ],
    exprTemplate: "({leftCondition} {raw:operator} {rightCondition})",
  },
  {
    id: "not",
    name: "not",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "boolean",
    parts: [blockText("not"), blockSocket("condition", "boolean")],
    exprTemplate: "(not {condition})",
  },
  {
    id: "between-compare",
    name: "0 < 0 < 0",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "boolean",
    parts: [
      blockInput("left", "0", "numeric"),
      blockSelect("firstOperator", "<", ["<", "≤", ">", "≥"]),
      blockInput("middle", "0", "numeric"),
      blockSelect("secondOperator", "<", ["<", "≤", ">", "≥"]),
      blockInput("right", "0", "numeric"),
    ],
    exprTemplate: "{raw:left} {pythonOperator:firstOperator} {raw:middle} {pythonOperator:secondOperator} {raw:right}",
  },
  {
    id: "pick-random",
    name: "pick random 1 to 10",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [
      blockText("pick random"),
      blockInput("start", "1", "numeric"),
      blockText("to"),
      blockInput("end", "10", "numeric"),
    ],
    exprTemplate: "int(round(urandom.uniform({raw:start}, {raw:end}), 2))",
  },
  {
    id: "round-decimals",
    name: "round 0 to 0 decimal places",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [
      blockText("round"),
      blockInput("value", "0", "numeric"),
      blockText("to"),
      blockInput("places", "0", "numeric"),
      blockText("decimal places"),
    ],
    exprTemplate: "int(round({raw:value}, {raw:places}))",
  },
  {
    id: "math-function",
    name: "abs of 0",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [
      blockSelect("function", "abs", [
        "abs",
        "floor",
        "ceiling",
        "sqrt",
        "sin",
        "cos",
        "tan",
        "asin",
        "acos",
        "atan",
        "ln",
        "log",
        "exp",
        "10^",
        "-",
      ]),
      blockText("of"),
      blockInput("value", "0", "numeric"),
    ],
    exprTemplate: "{mathFunction:function:value}",
  },
  {
    id: "atan2",
    name: "atan2 of x: 1 y: 1",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [
      blockText("atan2 of x:"),
      blockInput("x", "1", "numeric"),
      blockText("y:"),
      blockInput("y", "1", "numeric"),
    ],
    exprTemplate: "math.atan2({raw:y}, {raw:x}) / math.pi * 180",
  },
  {
    id: "remainder",
    name: "remainder of 0 / 1",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [
      blockText("remainder of"),
      blockInput("left", "0", "numeric"),
      blockText("/"),
      blockInput("right", "1", "numeric"),
    ],
    exprTemplate: "({raw:left} % {raw:right})",
  },
  {
    id: "join-text",
    name: "join apple banana",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [blockText("join"), blockInput("left", "apple"), blockInput("right", "banana")],
    exprTemplate: "(str({json:left}) + str({json:right}))",
  },
  {
    id: "letter-of",
    name: "letter 1 of apple",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [
      blockText("letter"),
      blockInput("index", "1", "numeric"),
      blockText("of"),
      blockInput("text", "apple"),
    ],
    exprTemplate: "{json:text}[{raw:index} - 1]",
  },
  {
    id: "length-of",
    name: "length of apple",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [blockText("length of"), blockInput("text", "apple")],
    exprTemplate: "len({json:text})",
  },
  {
    id: "contains-text",
    name: "apple contains a?",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "boolean",
    parts: [
      blockInput("text", "apple"),
      blockText("contains"),
      blockInput("needle", "a"),
      blockText("?"),
    ],
    exprTemplate: "({json:needle} in {json:text})",
  },
  {
    id: "convert-value",
    name: "convert 0 to text",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [
      blockText("convert"),
      blockInput("value", "0", "numeric"),
      blockText("to"),
      blockSelect("kind", "text", ["text", "number"]),
    ],
    exprTemplate: "{const:kind}({raw:value})",
  },
  {
    id: "brain-button",
    name: "Brain left button pressed?",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "boolean",
    parts: [
      blockText("Brain"),
      blockSelect("button", "left", ["left", "center", "right"]),
      blockText("button pressed?"),
    ],
    exprTemplate: "brain.button{title:button}.pressing()",
  },
  {
    id: "battery-capacity",
    name: "battery capacity in %",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "reporter",
    parts: [blockText("battery capacity in %")],
    exprTemplate: "brain.battery.capacity()",
  },
  {
    id: "when-brain-button",
    name: "when Brain left button pressed",
    category: "Sensing",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [
      blockText("when Brain"),
      blockSelect("button", "left", ["left", "center", "right"]),
      blockText("button"),
      blockSelect("state", "pressed", ["pressed", "released"]),
    ],
  },
  {
    id: "bumper-pressed",
    name: "Bumper3 pressed?",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "boolean",
    parts: [blockSelect("device", "Bumper3", ["Bumper3"]), blockText("pressed?")],
    exprTemplate: "{device:device}.pressing()",
  },
  {
    id: "when-bumper",
    name: "when Bumper3 pressed",
    category: "Sensing",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [
      blockText("when"),
      blockSelect("device", "Bumper3", ["Bumper3"]),
      blockSelect("state", "pressed", ["pressed", "released"]),
    ],
  },
  {
    id: "touchled-color",
    name: "set TouchLED2 color to none",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "TouchLED2", ["TouchLED2"]),
      blockText("color to"),
      blockSelect("color", "none", ["none", "red", "green", "blue", "yellow"]),
    ],
    codeTemplate: "{device:device}.set_color({const:color})",
  },
  {
    id: "touchled-brightness",
    name: "set TouchLED2 brightness to 50 %",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "TouchLED2", ["TouchLED2"]),
      blockText("brightness to"),
      blockInput("amount", "50", "numeric"),
      blockText("%"),
    ],
    codeTemplate: "{device:device}.set_brightness({raw:amount})",
  },
  {
    id: "touchled-fade",
    name: "set TouchLED2 fade to slow",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "TouchLED2", ["TouchLED2"]),
      blockText("fade to"),
      blockSelect("speed", "slow", ["slow", "fast"]),
    ],
    codeTemplate: "{device:device}.set_fade({const:speed})",
  },
  {
    id: "touchled-pressed",
    name: "TouchLED2 pressed?",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "boolean",
    parts: [blockSelect("device", "TouchLED2", ["TouchLED2"]), blockText("pressed?")],
    exprTemplate: "{device:device}.pressing()",
  },
  {
    id: "when-touchled",
    name: "when TouchLED2 pressed",
    category: "Sensing",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [
      blockText("when"),
      blockSelect("device", "TouchLED2", ["TouchLED2"]),
      blockSelect("state", "pressed", ["pressed", "released"]),
    ],
  },
  {
    id: "when-optical-object",
    name: "when Optical10 detects an object",
    category: "Sensing",
    color: BLOCK_COLORS.Events,
    shape: "hat",
    parts: [
      blockText("when"),
      blockSelect("device", "Optical10", ["Optical10"]),
      blockText("detects"),
      blockText("an object"),
    ],
  },
  {
    id: "color-light",
    name: "set Color9 light to 50 %",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "Color9", ["Color9", "Optical10"]),
      blockText("light to"),
      blockInput("power", "50", "numeric"),
      blockText("%"),
    ],
    codeTemplate: "{device:device}.set_light_power({raw:power}, PERCENT)",
  },
  {
    id: "color-found",
    name: "Color9 found an object?",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "boolean",
    parts: [blockSelect("device", "Color9", ["Color9", "Optical10"]), blockText("found an object?")],
    exprTemplate: "{device:device}.is_near_object()",
  },
  {
    id: "color-detects",
    name: "Color9 detects red?",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "boolean",
    parts: [
      blockSelect("device", "Color9", ["Color9", "Optical10"]),
      blockText("detects"),
      blockSelect("color", "red", ["red", "green", "blue", "yellow"]),
      blockText("?"),
    ],
    exprTemplate: "{device:device}.color() == {const:color}",
  },
  {
    id: "distance-object-distance",
    name: "Distance7 object distance in mm",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "reporter",
    parts: [
      blockSelect("device", "Distance7", ["Distance7"]),
      blockText("object distance in"),
      blockSelect("unit", "mm", ["mm", "inches"]),
    ],
    exprTemplate: "{device:device}.object_distance({const:unit})",
  },
  {
    id: "distance-found",
    name: "Distance7 found an object?",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "boolean",
    parts: [blockSelect("device", "Distance7", ["Distance7"]), blockText("found an object?")],
    exprTemplate: "{device:device}.is_object_detected()",
  },
  {
    id: "distance-velocity",
    name: "Distance7 object velocity in m/s",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "reporter",
    parts: [blockSelect("device", "Distance7", ["Distance7"]), blockText("object velocity in m/s")],
    exprTemplate: "{device:device}.object_velocity()",
  },
  {
    id: "distance-size",
    name: "Distance7 object size is small?",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "boolean",
    parts: [
      blockSelect("device", "Distance7", ["Distance7"]),
      blockText("object size is"),
      blockSelect("size", "small", ["small", "medium", "large"]),
      blockText("?"),
    ],
    exprTemplate: "{device:device}.object_size() == {const:size}",
  },
  {
    id: "optical-light",
    name: "set Optical10 light on",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "Optical10", ["Optical10"]),
      blockText("light"),
      blockSelect("state", "on", ["on", "off"]),
    ],
    codeTemplate: "{device:device}.set_light({const:state})",
  },
  {
    id: "optical-light-power",
    name: "set Optical10 light power to 50 %",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "Optical10", ["Optical10"]),
      blockText("light power to"),
      blockInput("power", "50", "numeric"),
      blockText("%"),
    ],
    codeTemplate: "{device:device}.set_light_power({raw:power}, PERCENT)",
  },
  {
    id: "sensor-color-name",
    name: "Color9 color name",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "reporter",
    parts: [blockSelect("device", "Color9", ["Color9", "Optical10"]), blockText("color name")],
    exprTemplate: "convert_color_to_string({device:device}.color())",
  },
  {
    id: "sensor-brightness",
    name: "Color9 brightness in %",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "reporter",
    parts: [blockSelect("device", "Color9", ["Color9", "Optical10"]), blockText("brightness in %")],
    exprTemplate: "{device:device}.brightness()",
  },
  {
    id: "sensor-hue",
    name: "Color9 hue in degrees",
    category: "Sensing",
    color: BLOCK_COLORS.Sensing,
    shape: "reporter",
    parts: [blockSelect("device", "Color9", ["Color9", "Optical10"]), blockText("hue in degrees")],
    exprTemplate: "{device:device}.hue()",
  },
  {
    id: "gyro-calibrate",
    name: "calibrate Gyro5 for 2 seconds",
    category: "Inertial",
    color: BLOCK_COLORS.Inertial,
    shape: "stack",
    parts: [
      blockText("calibrate"),
      blockSelect("device", "Gyro5", ["Gyro5", "BrainInertial"]),
      blockText("for"),
      blockSelect("seconds", "2", ["1", "2", "3"]),
      blockText("seconds"),
    ],
    codeTemplate: "{device:device}.calibrate({raw:seconds})",
  },
  {
    id: "inertial-heading",
    name: "BrainInertial heading in degrees",
    category: "Inertial",
    color: BLOCK_COLORS.Inertial,
    shape: "reporter",
    parts: [blockSelect("device", "BrainInertial", ["BrainInertial", "Gyro5"]), blockText("heading in degrees")],
    exprTemplate: "{device:device}.heading(DEGREES)",
  },
  {
    id: "inertial-rotation",
    name: "BrainInertial rotation in degrees",
    category: "Inertial",
    color: BLOCK_COLORS.Inertial,
    shape: "reporter",
    parts: [blockSelect("device", "BrainInertial", ["BrainInertial", "Gyro5"]), blockText("rotation in degrees")],
    exprTemplate: "{device:device}.rotation(DEGREES)",
  },
  {
    id: "inertial-set-heading",
    name: "set BrainInertial heading to 0 degrees",
    category: "Inertial",
    color: BLOCK_COLORS.Inertial,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "BrainInertial", ["BrainInertial", "Gyro5"]),
      blockText("heading to"),
      blockInput("degrees", "0", "numeric"),
      blockText("degrees"),
    ],
    codeTemplate: "{device:device}.set_heading({raw:degrees}, DEGREES)",
  },
  {
    id: "inertial-set-rotation",
    name: "set BrainInertial rotation to 0 degrees",
    category: "Inertial",
    color: BLOCK_COLORS.Inertial,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("device", "BrainInertial", ["BrainInertial", "Gyro5"]),
      blockText("rotation to"),
      blockInput("degrees", "0", "numeric"),
      blockText("degrees"),
    ],
    codeTemplate: "{device:device}.set_rotation({raw:degrees}, DEGREES)",
  },
  {
    id: "inertial-acceleration",
    name: "BrainInertial acceleration of x axis in g",
    category: "Inertial",
    color: BLOCK_COLORS.Inertial,
    shape: "reporter",
    parts: [
      blockSelect("device", "BrainInertial", ["BrainInertial"]),
      blockText("acceleration of"),
      blockSelect("axis", "x", ["x", "y", "z"]),
      blockText("axis in g"),
    ],
    exprTemplate: "{device:device}.acceleration({const:axis})",
  },
  {
    id: "inertial-gyro-rate",
    name: "BrainInertial gyro rate of x axis in dps",
    category: "Inertial",
    color: BLOCK_COLORS.Inertial,
    shape: "reporter",
    parts: [
      blockSelect("device", "BrainInertial", ["BrainInertial"]),
      blockText("gyro rate of"),
      blockSelect("axis", "x", ["x", "y", "z"]),
      blockText("axis in dps"),
    ],
    exprTemplate: "{device:device}.gyro_rate({const:axis}, DPS)",
  },
  {
    id: "inertial-orientation",
    name: "BrainInertial orientation of yaw in degrees",
    category: "Inertial",
    color: BLOCK_COLORS.Inertial,
    shape: "reporter",
    parts: [
      blockSelect("device", "BrainInertial", ["BrainInertial"]),
      blockText("orientation of"),
      blockSelect("axis", "yaw", ["yaw", "pitch", "roll"]),
      blockText("in degrees"),
    ],
    exprTemplate: "{device:device}.orientation({const:axis}, DEGREES)",
  },
  {
    id: "set-variable",
    name: "set myVariable to 1",
    category: "Logic",
    color: BLOCK_COLORS.Variables,
    shape: "stack",
    parts: [
      blockText("set"),
      blockSelect("variable", "myVariable", ["myVariable", "Something"]),
      blockText("to"),
      blockInput("value", "1", "numeric"),
    ],
    codeTemplate: "{raw:variable} = {raw:value}",
  },
  {
    id: "change-variable",
    name: "change myVariable by 1",
    category: "Logic",
    color: BLOCK_COLORS.Variables,
    shape: "stack",
    parts: [
      blockText("change"),
      blockSelect("variable", "myVariable", ["myVariable", "Something"]),
      blockText("by"),
      blockInput("value", "1", "numeric"),
    ],
    codeTemplate: "{raw:variable} = {raw:variable} + {raw:value}",
  },
  {
    id: "my-variable",
    name: "myVariable",
    category: "Logic",
    color: BLOCK_COLORS.Variables,
    shape: "pill",
    parts: [blockText("myVariable")],
    exprTemplate: "myVariable",
  },
  {
    id: "something-variable",
    name: "Something",
    category: "Logic",
    color: BLOCK_COLORS.Variables,
    shape: "pill",
    parts: [blockText("Something")],
    exprTemplate: "Something",
  },
  {
    id: "comment",
    name: "comment",
    category: "Logic",
    color: BLOCK_COLORS.Comments,
    shape: "stack",
    parts: [blockInput("text", "comment")],
    codeTemplate: "# {raw:text}",
  },
  {
    id: "number-literal",
    name: "0",
    category: "Logic",
    color: BLOCK_COLORS.Operators,
    shape: "reporter",
    parts: [blockInput("value", "0", "numeric")],
    exprTemplate: "{raw:value}",
  },
  {
    id: "switch-case",
    name: "switch",
    category: "Switch",
    color: BLOCK_COLORS.Switch,
    shape: "c",
    controlType: "switch",
    parts: [blockInput("value", "", "text")],
  },
  {
    id: "switch-boolean",
    name: "switch condition",
    category: "Switch",
    color: BLOCK_COLORS.Switch,
    shape: "boolean",
    parts: [blockInput("condition", "", "text")],
    exprTemplate: "bool({raw:condition})",
  },
];

const BLOCK_CATEGORIES = [
  { name: "Drivetrain", color: BLOCK_COLORS.Drivetrain },
  { name: "Motion", color: BLOCK_COLORS.Motion },
  { name: "Sound", color: BLOCK_COLORS.Sound },
  { name: "Screen", color: BLOCK_COLORS.Screen },
  { name: "Controller", color: BLOCK_COLORS.Controller },
  { name: "Sensing", color: BLOCK_COLORS.Sensing },
  { name: "Inertial", color: BLOCK_COLORS.Inertial },
  { name: "Console", color: BLOCK_COLORS.Console },
  { name: "Logic", color: BLOCK_COLORS.Logic },
  { name: "Switch", color: BLOCK_COLORS.Switch },
];

const DEVICE_TYPES = [
  { type: "Motor Group", name: "MotorGroup", className: "motor", ports: 2 },
  { type: "Motor", name: "Motor", className: "motor", ports: 1 },
  { type: "Bumper", name: "Bumper", className: "bumper", ports: 1 },
  { type: "Distance", name: "Distance", className: "distance", ports: 1 },
  { type: "TouchLED", name: "TouchLED", className: "touchled", ports: 1 },
  { type: "Color", name: "Color", className: "color", ports: 1 },
  { type: "Optical", name: "Optical", className: "optical", ports: 1 },
  { type: "Gyro", name: "Gyro", className: "inertial", ports: 1 },
  { type: "Pneumatic", name: "Pneumatic", className: "pneumatic", ports: 1 },
  { type: "Vision", name: "Vision", className: "vision", ports: 1 },
  { type: "AiVision", name: "AiVision", className: "vision", ports: 1 },
];

const EDITOR_PANEL_TOOLS = [
  { id: "code", label: "<>" },
  { id: "devices", label: "DEV" },
];

function getDeviceType(type) {
  return DEVICE_TYPES.find((device) => device.type === type) ?? DEVICE_TYPES[0];
}

function getDevices(project) {
  return (project.devices ?? []).map(device => ({
    ...device,
    id: device.id || `device-${device.type}-${(device.ports || []).join('-')}-${device.name}`,
    className: device.className || DEVICE_TYPES.find(type => type.type === device.type)?.className || '',
  }));
}

function makeDeviceName(typeInfo, devices, ports) {
  if (typeInfo.type === "Controller") return "Controller";
  if (typeInfo.type.includes("Drivetrain")) return "Drivetrain";

  const firstPort = ports[0];
  const suffix = firstPort ? String(firstPort) : String(devices.length + 1);
  return `${typeInfo.name}${suffix}`;
}

function getUsedPorts(devices, exceptDeviceId = "") {
  return new Set(
    devices
      .filter((device) => device.id !== exceptDeviceId)
      .flatMap((device) => device.ports ?? [])
  );
}

function getDeviceOptions(devices, fallback, group = "") {
  const groups = Array.isArray(group) ? group.filter(Boolean) : [group].filter(Boolean);
  const matches = devices
    .filter((device) => groups.length === 0 || groups.includes(device.className || DEVICE_TYPES.find(type => type.type === device.type)?.className))
    .map((device) => device.name);

  if (matches.length > 0) return Array.from(new Set(matches));
  return fallback ? [fallback] : [];
}

function getDeviceByName(devices, name) {
  return devices.find((device) => device.name === name);
}

function getMotionDirectionOptions(devices, block) {
  if (block.category !== "Motion" || !block.fields?.device) {
    return [
      { value: "forward", label: "forward" },
      { value: "reverse", label: "reverse" },
    ];
  }

  const device = getDeviceByName(devices, block.fields.device);
  const labels = device?.directionLabels ?? {};

  return [
    { value: "forward", label: labels.forward || "forward" },
    { value: "reverse", label: labels.reverse || "reverse" },
  ];
}

function deviceGroupForBlock(block, fallback = "") {
  if (block.deviceGroup) return block.deviceGroup;
  if (block.category === "Drivetrain") return "drivetrain";
  if (block.category === "Motion") return "motor";
  if (block.category === "Controller") return "controller";

  const text = `${block.id} ${block.name}`.toLowerCase();
  if (text.includes("bumper")) return "bumper";
  if (text.includes("touchled")) return "touchled";
  if (text.includes("distance")) return "distance";
  if (text.includes("optical")) return "optical";
  if (text.includes("color")) return "color";
  if (text.includes("gyro") || text.includes("inertial")) return "inertial";

  return fallback;
}

function deviceGroupsForName(name = "") {
  const normalized = String(name).trim().toLowerCase();
  if (!normalized) return [];

  const directMatches = DEVICE_TYPES.filter((deviceType) => {
    const typeName = deviceType.name.toLowerCase();
    const typeLabel = deviceType.type.toLowerCase();
    return normalized.startsWith(typeName) || normalized.startsWith(typeLabel);
  }).map((deviceType) => deviceType.className);

  if (normalized.startsWith("braininertial")) directMatches.push("inertial");

  return Array.from(new Set(directMatches));
}

function getPartDeviceGroups(part, block) {
  if (!part || part.key !== "device") return [];

  const explicitGroups = Array.isArray(part.deviceGroup)
    ? part.deviceGroup
    : String(part.deviceGroup ?? "")
        .split(",")
        .map((group) => group.trim())
        .filter(Boolean);

  const optionGroups = (part.options ?? []).flatMap((option) =>
    deviceGroupsForName(option)
  );
  const fallbackGroup = deviceGroupForBlock(block);

  return Array.from(
    new Set([
      ...explicitGroups,
      ...optionGroups,
      ...(fallbackGroup ? [fallbackGroup] : []),
    ])
  );
}

function blockDeviceGroups(block) {
  const partGroups = (block.parts ?? [])
    .filter((part) => part.key === "device")
    .flatMap((part) => getPartDeviceGroups(part, block));

  if (partGroups.length > 0) return Array.from(new Set(partGroups));

  const fallbackGroup = deviceGroupForBlock(block);
  return fallbackGroup ? [fallbackGroup] : [];
}

function blockVisibleForDevices(block, devices) {
  const groups = blockDeviceGroups(block);
  if (groups.length === 0) return true;

  return devices.some((device) => groups.includes(device.className || DEVICE_TYPES.find(type => type.type === device.type)?.className));
}

function deviceShortLabel(deviceType) {
  const labels = {
    "Motor Group": "MG",
    Motor: "M",
    Bumper: "B",
    Distance: "D",
    TouchLED: "TL",
    Color: "C",
    Optical: "O",
    Gyro: "G",
    Pneumatic: "P",
  };

  return labels[deviceType] ?? deviceType.slice(0, 2).toUpperCase();
}

function makeBlockInstance(block) {
  const fields = {};

  (block.parts ?? []).forEach((part) => {
    if (part.key) fields[part.key] = part.value;
  });

  return {
    ...block,
    fields,
    valueBlocks: {},
    socketBlocks: {},
    condition: null,
    children: [],
    elseIfBranches: [],
    elseChildren: [],
    instanceId: `${block.id}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}`,
  };
}

function makeDefaultStarterBlock() {
  const starter = BLOCK_LIBRARY.find((block) => block.id === "when-started");

  return {
    ...starter,
    fields: {},
    valueBlocks: {},
    socketBlocks: {},
    condition: null,
    children: [],
    elseIfBranches: [],
    elseChildren: [],
    instanceId: "when-started-default",
  };
}

function makeDefaultStack(blocks = []) {
  return {
    id: "stack-main",
    name: "Main",
    blocks: blocks.length ? blocks : [makeDefaultStarterBlock()],
  };
}

function getProjectStacks(project) {
  if (project.stacks?.length) return project.stacks;
  return [makeDefaultStack(project.blocks ?? [])];
}

function getProjectArrangeBlocks(project) {
  return project.arrangeBlocks ?? [];
}

function makeVariableBlock(variableName) {
  return {
    id: `variable-${variableName}`,
    name: variableName,
    category: "Logic",
    color: BLOCK_COLORS.Variables,
    shape: "pill",
    parts: [blockText(variableName)],
    exprTemplate: variableName,
  };
}

function slugifyIdentifier(value, fallback = "custom_block") {
  const slug = String(value ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^(\d)/, "_$1")
    .replace(/^_+|_+$/g, "");

  return slug || fallback;
}

function customBlockFunctionName(customBlock) {
  if (customBlock?.functionName) return customBlock.functionName;
  return `myblock_${slugifyIdentifier(customBlock?.name, "block")}`;
}

function customArgKey(customBlockId, argName) {
  return `${customBlockId}__${slugifyIdentifier(argName, "argument")}`;
}

function customBlockParts(customBlock, mode = "call") {
  const parts = mode === "define" ? [blockText("define")] : [];
  parts.push(blockText(customBlock.name || "my block"));

  (customBlock.items ?? []).forEach((item, index) => {
    if (item.kind === "label") {
      if (item.label?.trim()) parts.push(blockText(item.label.trim()));
      return;
    }

    const key = customArgKey(customBlock.id, item.name || `arg${index + 1}`);
    const label = item.name || `arg${index + 1}`;

    if (mode === "define") {
      parts.push(blockArgument(key, label, item.type === "boolean" ? "boolean" : "reporter"));
    } else if (item.type === "boolean") {
      parts.push(blockSocket(key, "boolean"));
    } else {
      parts.push(blockInput(key, label, item.type === "number" ? "numeric" : "text"));
    }
  });

  return parts;
}

function makeCustomDefinitionBlock(customBlock) {
  return {
    id: `custom-define-${customBlock.id}`,
    customBlockId: customBlock.id,
    functionName: customBlockFunctionName(customBlock),
    name: `define ${customBlock.name}`,
    category: "Logic",
    color: BLOCK_COLORS.Variables,
    shape: "hat",
    customType: "definition",
    parts: customBlockParts(customBlock, "define"),
  };
}

function makeCustomCallBlock(customBlock) {
  return {
    id: `custom-call-${customBlock.id}`,
    customBlockId: customBlock.id,
    functionName: customBlockFunctionName(customBlock),
    name: customBlock.name,
    category: "Logic",
    color: BLOCK_COLORS.Variables,
    shape: "stack",
    customType: "call",
    parts: customBlockParts(customBlock, "call"),
  };
}

function makeCustomArgumentBlock(customBlock, arg) {
  const key = customArgKey(customBlock.id, arg.name);
  const isBoolean = arg.type === "boolean";

  return {
    id: `custom-arg-${key}`,
    customBlockId: customBlock.id,
    argKey: key,
    argName: arg.name,
    name: arg.name,
    category: "Logic",
    color: BLOCK_COLORS.Variables,
    shape: isBoolean ? "boolean" : "reporter",
    customType: "argument",
    parts: [blockText(arg.name)],
    exprTemplate: slugifyIdentifier(arg.name, "argument"),
  };
}

function canonicalBlockParts(block) {
  const canonicalBlock = BLOCK_LIBRARY.find((item) => item.id === block?.id);
  if (!canonicalBlock) return block?.parts ?? [];
  return canonicalBlock.parts ?? block.parts ?? [];
}

function syncBlockPartsToDevices(block, devices) {
  return canonicalBlockParts(block).map((part) => {
    if (part.type !== "select" || part.key !== "device") return part;

    const options = getDeviceOptions(devices, "", getPartDeviceGroups(part, block));
    const currentDevice = block.fields?.[part.key] ?? part.value;
    const nextValue =
      options.find((option) => option === currentDevice) ??
      options[0] ??
      currentDevice;

    return {
      ...part,
      value: nextValue,
      options: options.length ? options : [nextValue],
    };
  });
}

function syncRenderedBlockToDevices(block, devices) {
  if (!block) return block;

  const syncedParts = syncBlockPartsToDevices(block, devices);
  const deviceParts = syncedParts.filter(
    (part) => part.type === "select" && part.key === "device"
  );
  const nextDeviceValue = deviceParts[0]?.value;
  const nextFields =
    nextDeviceValue && block.fields?.device !== nextDeviceValue
      ? { ...(block.fields ?? {}), device: nextDeviceValue }
      : block.fields;

  return {
    ...block,
    parts: syncedParts,
    fields: nextFields,
    condition: block.condition
      ? syncRenderedBlockToDevices(block.condition, devices)
      : null,
    valueBlocks: Object.fromEntries(
      Object.entries(block.valueBlocks ?? {}).map(([key, valueBlock]) => [
        key,
        syncRenderedBlockToDevices(valueBlock, devices),
      ])
    ),
    socketBlocks: Object.fromEntries(
      Object.entries(block.socketBlocks ?? {}).map(([key, socketBlock]) => [
        key,
        syncRenderedBlockToDevices(socketBlock, devices),
      ])
    ),
    children: (block.children ?? []).map((child) =>
      syncRenderedBlockToDevices(child, devices)
    ),
    elseIfBranches: (block.elseIfBranches ?? []).map((branch) => ({
      ...branch,
      condition: branch.condition
        ? syncRenderedBlockToDevices(branch.condition, devices)
        : null,
      children: (branch.children ?? []).map((child) =>
        syncRenderedBlockToDevices(child, devices)
      ),
    })),
    elseChildren: (block.elseChildren ?? []).map((child) =>
      syncRenderedBlockToDevices(child, devices)
    ),
  };
}

function getBlockLibrary(project) {
  const variables = project.variables ?? [];
  const devices = getDevices(project);
  const customBlocks = project.customBlocks ?? [];
  const customArgumentBlocks = customBlocks.flatMap((customBlock) =>
    (customBlock.items ?? [])
      .filter((item) => item.kind === "argument")
      .map((arg) => makeCustomArgumentBlock(customBlock, arg))
  );

  return [
    ...BLOCK_LIBRARY.map((block) => ({
      ...block,
      parts: syncBlockPartsToDevices(block, devices),
    })),
    ...variables.map((variableName) => makeVariableBlock(variableName)),
    ...customBlocks.map(makeCustomCallBlock),
    ...customArgumentBlocks,
  ];
}

function blockDefaultExpanded(block) {
  return (block.parts ?? []).some((part) => part.type === "arrow" && part.value === "open");
}

function isBlockExpanded(block) {
  return (block.fields?.expanded ?? (blockDefaultExpanded(block) ? "open" : "closed")) === "open";
}

function getDisplayParts(block) {
  const parts = canonicalBlockParts(block);
  const displayParts = parts.length ? parts : [{ type: "text", value: block.name }];
  if (!isBlockExpanded(block)) return displayParts;

  if (block.id === "screen-print") {
    return [...displayParts, blockText("and set cursor to next row")];
  }

  if (block.id === "console-print") {
    return [...displayParts, blockText("and set cursor to next row")];
  }

  if (EXPANDABLE_WAIT_BLOCK_IDS.has(block.id)) {
    return [...displayParts, blockText("and don't wait")];
  }

  return displayParts;
}

function canLiveOnCanvas(block) {
  return Boolean(block && ["stack", "hat", "c"].includes(block.shape ?? "stack"));
}

function canLiveInArrange(block) {
  return Boolean(block && ["stack", "hat", "c", "boolean", "reporter", "pill"].includes(block.shape ?? "stack"));
}

function canLiveInStack(block) {
  return Boolean(block && ["stack", "c"].includes(block.shape ?? "stack"));
}

function canLiveInSocket(block, socketType) {
  if (!block) return false;
  if (socketType === "boolean") return block.shape === "boolean";
  if (socketType === "number") return ["reporter", "pill"].includes(block.shape);
  return ["reporter", "boolean", "pill"].includes(block.shape);
}

function normalizeDeviceName(value) {
  return slugifyIdentifier(String(value ?? "").replace(/\s+/g, ""), "device")
    .replace(/^([A-Z])/, (letter) => letter.toLowerCase());
}

function toPythonConstant(value) {
  const constants = {
    "%": "PERCENT",
    mm: "MM",
    inches: "INCHES",
    degrees: "DEGREES",
    turns: "TURNS",
    forward: "FORWARD",
    reverse: "REVERSE",
    right: "RIGHT",
    left: "LEFT",
    brake: "BRAKE",
    coast: "COAST",
    hold: "HOLD",
    rpm: "RPM",
    dps: "VelocityUnits.DPS",
    amps: "CurrentUnits.AMP",
    none: "Color.BLACK",
    red: "Color.RED",
    green: "Color.GREEN",
    blue: "Color.BLUE",
    yellow: "Color.YELLOW",
    purple: "Color.PURPLE",
    orange: "Color.ORANGE",
    on: "LedStateType.ON",
    off: "LedStateType.OFF",
    slow: "FadeType.SLOW",
    fast: "FadeType.FAST",
    small: "ObjectSizeType.SMALL",
    medium: "ObjectSizeType.MEDIUM",
    large: "ObjectSizeType.LARGE",
    text: "str",
    number: "float",
    x: "XAXIS",
    y: "YAXIS",
    z: "ZAXIS",
    yaw: "YAW",
    pitch: "PITCH",
    roll: "ROLL",
  };

  return constants[value] ?? String(value ?? "").toUpperCase().replace(/\W+/g, "_");
}

function toSoundConstant(value) {
  return String(value ?? "siren").toUpperCase().replace(/\W+/g, "_");
}

function toNoteDurationConstant(value) {
  return String(value ?? "half").toUpperCase();
}

function toNoteNumber(value) {
  return String(Math.max(0, ['C','D','E','F','G','A','B'].indexOf(value)));
}

function toNoteMilliseconds(value) {
  const durations = {
    whole: "1000",
    half: "500",
    quarter: "250",
    eighth: "125",
  };

  return durations[value] ?? "500";
}

function toPrecisionDigit(value) {
  const precisions = {
    1: "0",
    "0.1": "1",
    "0.01": "2",
  };

  return precisions[value] ?? "1";
}

function toConsoleColorCode(value) {
  const colors = {
    red: "31",
    green: "32",
    yellow: "33",
    blue: "34",
    purple: "35",
    orange: "33",
  };

  return colors[value] ?? "31";
}

function toControllerEnabled(value) {
  return String(value ?? "Disable").toLowerCase() === "enable" ? "True" : "False";
}

function formatMathFunction(functionName, value) {
  const formulas = {
    abs: `math.fabs(${value})`,
    floor: `math.floor(${value})`,
    ceiling: `math.ceil(${value})`,
    sqrt: `math.sqrt(${value})`,
    sin: `math.sin(${value} / 180.0 * math.pi)`,
    cos: `math.cos(${value} / 180.0 * math.pi)`,
    tan: `math.tan(${value} / 180.0 * math.pi)`,
    asin: `math.asin(${value}) / math.pi * 180`,
    acos: `math.acos(${value}) / math.pi * 180`,
    atan: `math.atan(${value}) / math.pi * 180`,
    ln: `math.log(${value})`,
    log: `math.log(${value}, 10)`,
    exp: `math.exp(${value})`,
    "10^": `math.pow(10, ${value})`,
    "-": `-${value}`,
  };

  return formulas[functionName] ?? `math.fabs(${value})`;
}

function toFontConstant(font, size) {
  const fontName = font === "monospaced" ? "MONO" : "PROP";
  const sizes = {
    small: "12",
    medium: "20",
    large: "30",
  };

  return `FontType.${fontName}${sizes[size] ?? "20"}`;
}

function toControllerButton(value) {
  return String(value ?? "E ▲")
    .replace(" ▲", "Up")
    .replace(" ▼", "Down")
    .replace(/\W/g, "");
}

function toBrainButtonProperty(value) {
  const mapping = {
    left: "buttonLeft",
    center: "buttonCenter",
    right: "buttonRight",
  };

  return mapping[String(value ?? "left").toLowerCase()] ?? "buttonLeft";
}

function toPythonOperator(value) {
  const operators = {
    "=": "==",
    "!=": "!=",
    "<=": "<=",
    ">=": ">=",
    "≠": "!=",
    "≤": "<=",
    "≥": ">=",
  };

  return operators[value] ?? value;
}

function toDisplayOperator(value) {
  const operators = {
    "!=": "≠",
    "<=": "≤",
    ">=": "≥",
  };

  return operators[value] ?? value;
}

function toMotionDirectionValue(optionEntries, value) {
  if (optionEntries.some((option) => option.value === value)) return value;
  return optionEntries.find((option) => option.label === value)?.value ?? value;
}

function getSocketBlock(block, key = "condition") {
  return block.socketBlocks?.[key] ?? (key === "condition" ? block.condition : null);
}

function customBlockArgsFromParts(block) {
  return (block.parts ?? [])
    .filter((part) => part.type === "argument" || part.key?.startsWith(`${block.customBlockId}__`))
    .map((part) => ({
      key: part.key,
      name: slugifyIdentifier(part.label ?? part.key?.split("__").pop(), "argument"),
      shape: part.shape ?? "reporter",
    }));
}

function customBlockCallArgs(block) {
  return customBlockArgsFromParts(block).map((arg) => {
    if (arg.shape === "boolean") {
      const socketBlock = getSocketBlock(block, arg.key);
      return socketBlock ? buildBlockCode(socketBlock) : "False";
    }

    return block.valueBlocks?.[arg.key]
      ? buildBlockCode(block.valueBlocks[arg.key])
      : JSON.stringify(block.fields?.[arg.key] ?? "");
  });
}

function formatTemplate(template, block) {
  const field = (key, fallback = "") =>
    block.valueBlocks?.[key]
      ? buildBlockCode(block.valueBlocks[key])
      : block.fields?.[key] ?? fallback;

  const socket = (key, fallback = "False") => {
    const socketBlock = getSocketBlock(block, key);
    return socketBlock ? buildBlockCode(socketBlock) : fallback;
  };

  return template.replace(/\{([a-zA-Z]+):([a-zA-Z0-9_]+)(?::([a-zA-Z0-9_]+))?\}/g, (
    _match,
    mode,
    key,
    extraKey
  ) => {
    if (mode === "raw") return field(key);
    if (mode === "json") {
      return block.valueBlocks?.[key]
        ? buildBlockCode(block.valueBlocks[key])
        : JSON.stringify(field(key));
    }
    if (mode === "const") return toPythonConstant(field(key));
    if (mode === "device") return normalizeDeviceName(field(key));
    if (mode === "title") {
      const value = field(key);
      return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
    }
    if (mode === "soundConst") return toSoundConstant(field(key));
    if (mode === "noteConst") return toNoteDurationConstant(field(key));
    if (mode === "noteNumber") return toNoteNumber(field(key));
    if (mode === "noteMs") return toNoteMilliseconds(field(key));
    if (mode === "precisionValue") return toPrecisionDigit(field(key));
    if (mode === "consoleColorCode") return toConsoleColorCode(field(key));
    if (mode === "controllerEnabled") return toControllerEnabled(field(key));
    if (mode === "mathFunction") return formatMathFunction(field(key), field(extraKey));
    if (mode === "fontConst") return toFontConstant(field(key), field(extraKey));
    if (mode === "controllerButton") return toControllerButton(field(key));
    if (mode === "pythonOperator") return toPythonOperator(field(key));

    return field(key);
  })
    .replace(/\{condition\}/g, socket("condition"))
    .replace(/\{leftCondition\}/g, socket("left"))
    .replace(/\{rightCondition\}/g, socket("right"));
}

function indentLines(source, indent) {
  return source
    .split("\n")
    .map((line) => (line ? `${indent}${line}` : line))
    .join("\n");
}

function buildBlockCode(block, indent = "") {
  if (!block) return "";

  const field = (key, fallback = "") =>
    block.valueBlocks?.[key]
      ? buildBlockCode(block.valueBlocks[key])
      : block.fields?.[key] ?? fallback;

  if (block.controlType || block.shape === "c") {
    const condition = getSocketBlock(block)
      ? buildBlockCode(getSocketBlock(block))
      : "False";
    const childLines = block.children?.length
      ? block.children.map((child) => buildBlockCode(child, `${indent}    `))
      : [`${indent}    pass`];
    const elseLines = block.elseChildren?.length
      ? block.elseChildren.map((child) => buildBlockCode(child, `${indent}    `))
      : [`${indent}    pass`];

    if (block.controlType === "repeat") {
      return [`${indent}for repeat_count in range(${field("count", "10")}):`, ...childLines].join("\n");
    }

    if (block.controlType === "forever") {
      return [`${indent}while True:`, ...childLines].join("\n");
    }

    if (block.controlType === "repeatUntil") {
      return [`${indent}while not (${condition}):`, ...childLines].join("\n");
    }

    if (block.controlType === "while") {
      return [`${indent}while ${condition}:`, ...childLines].join("\n");
    }

    if (block.controlType === "ifElse") {
      const elseIfLines = (block.elseIfBranches ?? []).flatMap((branch) => {
        const branchCondition = branch.condition
          ? buildBlockCode(branch.condition)
          : "False";
        const branchChildren = branch.children?.length
          ? branch.children.map((child) => buildBlockCode(child, `${indent}    `))
          : [`${indent}    pass`];

        return [`${indent}elif ${branchCondition}:`, ...branchChildren];
      });

      return [
        `${indent}if ${condition}:`,
        ...childLines,
        ...elseIfLines,
        `${indent}else:`,
        ...elseLines,
      ].join("\n");
    }

    if (block.controlType === "switch") {
      return [`${indent}match ${field("value", "value")}:`, ...childLines].join("\n");
    }

    return [`${indent}if ${condition}:`, ...childLines].join("\n");
  }

  if (block.id === "when-started") {
    return `${indent}# when started`;
  }

  if (block.customType === "definition") {
    return `${indent}# define ${block.name ?? "custom block"}`;
  }

  if (block.customType === "call") {
    const args = customBlockCallArgs(block).join(", ");
    return `${indent}${customBlockFunctionName(block)}(${args})`;
  }

  if (block.customType === "argument") {
    return slugifyIdentifier(block.argName ?? block.name, "argument");
  }

  if (block.id === "screen-print") {
    const lines = [formatTemplate("brain.screen.print({json:text})", block)];
    if (isBlockExpanded(block)) lines.push("brain.screen.next_row()");
    return indentLines(lines.join("\n"), indent);
  }

  if (block.id === "console-print") {
    const template = isBlockExpanded(block)
      ? "print({json:text})"
      : "print({json:text}, end=\"\")";
    return indentLines(formatTemplate(template, block), indent);
  }

  if (isBlockExpanded(block)) {
    const noWaitTemplates = {
      "drive-for": "drivetrain.drive_for({const:direction}, {raw:amount}, {const:unit}, wait=False)",
      "turn-for": "drivetrain.turn_for({const:direction}, {raw:degrees}, DEGREES, wait=False)",
      "turn-heading": "drivetrain.turn_to_heading({raw:degrees}, DEGREES, wait=False)",
      "turn-rotation": "drivetrain.turn_to_rotation({raw:degrees}, DEGREES, wait=False)",
      "motor-spin-for": "{device:device}.spin_for({const:direction}, {raw:amount}, {const:unit}, wait=False)",
      "motor-spin-to": "{device:device}.spin_to_position({raw:amount}, {const:unit}, wait=False)",
    };

    if (noWaitTemplates[block.id]) {
      return indentLines(formatTemplate(noWaitTemplates[block.id], block), indent);
    }
  }

  if (block.codeTemplate) {
    return indentLines(formatTemplate(block.codeTemplate, block), indent);
  }

  if (block.exprTemplate) {
    return formatTemplate(block.exprTemplate, block);
  }

  return `${indent}${block.python ?? ""}`;
}

function buildIndentedBlockBody(blocks, indent = "    ") {
  if (!blocks?.length) return [`${indent}pass`];
  return blocks.map((block) => buildBlockCode(block, indent));
}

const GENERATED_GLOBALS =
  "global myVariable, my_event, screen_precision, console_precision, remote_control_code_enabled";

function buildEventStackCode(blocks, stackIndex, eventCounts = {}) {
  if (!blocks?.length) return null;

  const [head, ...bodyBlocks] = blocks;
  const bodyLines = buildIndentedBlockBody(bodyBlocks);

  if (head.id === "when-started") {
    const startedIndex = eventCounts.started ?? 1;
    const functionName = `when_started${startedIndex}`;
    return {
      definitions: [
        `def ${functionName}():`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
      ],
      registrations: [],
      startup:
        startedIndex === 1
          ? [`${functionName}()`]
          : [`ws${startedIndex} = Thread( ${functionName} )`],
    };
  }

  const field = (key, fallback = "") => head.fields?.[key] ?? fallback;
  const normalizedDevice = normalizeDeviceName(field("device"));
  const state = String(field("state", "pressed")).toLowerCase();

  if (head.id === "when-brain-button") {
    const button = String(field("button", "left")).toLowerCase();
    const handlerName = `button${button.charAt(0).toUpperCase()}${button.slice(1)}_${state}_callback_${stackIndex}`;
    return {
      definitions: [
        `def ${handlerName}():`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
      ],
      registrations: [
        `brain.${toBrainButtonProperty(button)}.${state}(${handlerName})`,
      ],
      startup: [],
    };
  }

  if (head.id === "when-controller-button") {
    const button = toControllerButton(field("button", "E ▲"));
    const handlerName = `controllerbutton${button}_${state}_callback_${stackIndex}`;
    return {
      definitions: [
        `def ${handlerName}():`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
      ],
      registrations: [
        `controller.button${button}.${state}(${handlerName})`,
      ],
      startup: [],
    };
  }

  if (head.id === "when-controller-axis") {
    const axis = String(field("axis", "A")).replace(/\W/g, "");
    const handlerName = `controlleraxis${axis}Changed_callback_${stackIndex}`;
    return {
      definitions: [
        `def ${handlerName}():`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
      ],
      registrations: [
        `controller.axis${axis}.changed(${handlerName})`,
      ],
      startup: [],
    };
  }

  if (head.id === "when-bumper" || head.id === "when-touchled") {
    const handlerName = `${normalizedDevice}_${state}_callback_${stackIndex}`;
    return {
      definitions: [
        `def ${handlerName}():`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
      ],
      registrations: [
        `${normalizedDevice}.${state}(${handlerName})`,
      ],
      startup: [],
    };
  }

  if (head.id === "when-optical-object") {
    const handlerName = `${normalizedDevice}_detects_object_callback_${stackIndex}`;
    return {
      definitions: [
        `def ${handlerName}():`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
      ],
      registrations: [
        `${normalizedDevice}.object_detected(${handlerName})`,
      ],
      startup: [],
    };
  }

  if (head.id === "when-timer") {
    const seconds = field("seconds", "1");
    const handlerName = `event_timer_callback_${stackIndex}`;
    return {
      definitions: [
        `def ${handlerName}():`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
      ],
      registrations: [
        `brain.timer.event(${handlerName}, (${seconds}) * 1000)`,
      ],
      startup: [],
    };
  }

  if (head.id === "when-receive") {
    const eventName = field("event", "my_event");
    const handlerName = `${eventName}_callback_${stackIndex}`;
    return {
      definitions: [
        `def ${handlerName}():`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
      ],
      registrations: [
        `${eventName}(${handlerName})`,
      ],
      startup: [],
    };
  }

  return null;
}

function buildProjectPython(stacks) {
  const sections = {
    definitions: [],
    registrations: [],
    startup: [],
    main: [],
  };
  const eventCounts = {
    started: 0,
  };

  stacks.forEach((stack, index) => {
    const head = stack.blocks?.[0];
    if (head?.id === "when-started") eventCounts.started += 1;

    if (head?.customType === "definition") {
      const args = customBlockArgsFromParts(head).map((arg) => arg.name).join(", ");
      const bodyLines = buildIndentedBlockBody((stack.blocks ?? []).slice(1));
      sections.definitions.push(
        `# Stack: ${stack.name}`,
        `def ${customBlockFunctionName(head)}(${args}):`,
        `    ${GENERATED_GLOBALS}`,
        ...bodyLines,
        ""
      );
      return;
    }

    const eventStack = buildEventStackCode(stack.blocks ?? [], index, eventCounts);
    if (eventStack) {
      sections.definitions.push(`# Stack: ${stack.name}`, ...eventStack.definitions, "");
      sections.registrations.push(...eventStack.registrations);
      sections.startup.push(...eventStack.startup);
      return;
    }

    if ((stack.blocks ?? []).length) {
      sections.main.push(
        `# Stack: ${stack.name}`,
        ...(stack.blocks ?? []).map((block) => buildBlockCode(block)),
        ""
      );
    }
  });

  return [
    "screen_precision = 0",
    "console_precision = 0",
    "remote_control_code_enabled = True",
    "myVariable = 0",
    "my_event = Event()",
    "",
    ...sections.definitions,
    ...(sections.registrations.length
      ? [
          "# system event handlers",
          ...sections.registrations,
          "# add 15ms delay to make sure events are registered correctly.",
          "wait(15, MSEC)",
          "",
        ]
      : []),
    ...sections.main,
    ...sections.startup,
  ]
    .filter((line, index, lines) => {
      if (line !== "") return true;
      return lines[index - 1] !== "";
    })
    .join("\n");
}

const IQPYTHON_DEFAULTS = {
  mode: "Text",
  hardwareTarget: "brain",
  textLanguage: "python",
  slot: 0,
  platform: "IQ",
  sdkVersion: "20230818.11.00.00",
  appVersion: "4.62.0",
  minVersion: "4.60.0",
  fileFormat: "2.0.0",
  targetBrainGen: "Second",
  v5SoundsEnabled: false,
  aiVisionSettings: {
    colors: [],
    codes: [],
    tags: true,
    AIObjects: true,
    AIObjectModel: [],
    aiModelDropDownValue: null,
  },
  target: "Physical",
};

const DEVICE_CONFIG_CLASS_TO_TYPE = {
  motor: "Motor",
  motor_group: "Motor Group",
  motorgroup: "Motor Group",
  bumper: "Bumper",
  distance: "Distance",
  touchled: "TouchLED",
  color: "Color",
  optical: "Optical",
  gyro: "Gyro",
  inertial: "Gyro",
  pneumatic: "Pneumatic",
};

const DEVICE_PYTHON_CLASSES = {
  Bumper: "Bumper",
  Distance: "Distance",
  TouchLED: "Touchled",
  Color: "ColorSensor",
  Optical: "Optical",
  Gyro: "Gyro",
  Pneumatic: "Pneumatic",
  Vision: "Vision",
  AiVision: "AiVision",
};

function sanitizeProjectFileName(name) {
  return String(name || "GranolaCode")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 80) || "GranolaCode";
}

function projectTitleFromFileName(fileName, projects) {
  const baseTitle =
    String(fileName || "Imported Project").replace(/\.(iqblocks|iqpython|json)$/i, "") ||
    "Imported Project";
  let title = baseTitle;
  let suffix = 2;

  while (projects[title]) {
    title = `${baseTitle} ${suffix}`;
    suffix += 1;
  }

  return title;
}

function normalizeIqJsonText(text) {
  return String(text ?? "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

function deviceTypeFromRobotConfig(config) {
  const configClass = String(config.deviceClass ?? "").toLowerCase();
  const configType = String(config.deviceType ?? "").toLowerCase();
  return (
    DEVICE_CONFIG_CLASS_TO_TYPE[configClass] ??
    DEVICE_CONFIG_CLASS_TO_TYPE[configType] ??
    DEVICE_TYPES.find((deviceType) => deviceType.type.toLowerCase() === configType)?.type ??
    ""
  );
}

function devicesFromRobotConfig(robotConfig = []) {
  return robotConfig
    .map((config, index) => {
      const type = deviceTypeFromRobotConfig(config);
      if (!type || type === "Controller" || type.includes("Drivetrain")) return null;

      const typeInfo = getDeviceType(type);
      const ports = Array.isArray(config.port)
        ? config.port.filter((port) => Number(port) > 0).map(Number)
        : [];
      const setting = config.setting ?? {};
      const deviceName =
        String(config.name ?? "").trim() || makeDeviceName(typeInfo, [], ports);
      const reversedSetting = setting.reversed;
      const reversed = Array.isArray(reversedSetting)
        ? reversedSetting.map((value) => String(value) === "true" || value === true)
        : Array.from({ length: typeInfo.ports }, (_, portIndex) =>
            portIndex === 0 && (String(reversedSetting) === "true" || reversedSetting === true)
          );

      return {
        id: `${type}-${index + 1}-${ports.join("-") || "brain"}`,
        type,
        name: deviceName,
        className: typeInfo.className,
        ports,
        ...(type === "Motor" || type === "Motor Group"
          ? {
              directionLabels: {
                forward: setting.fwd || "forward",
                reverse: setting.rev || "reverse",
              },
              reversed,
            }
          : {}),
      };
    })
    .filter(Boolean);
}

function stripWhenStartedCode(textContent = "") {
  const lines = String(textContent).split(/\r?\n/);
  const kept = [];
  let skippingFunction = false;

  lines.forEach((line) => {
    if (/^def\s+when_started\d+\s*\(/.test(line)) {
      skippingFunction = true;
      return;
    }

    if (skippingFunction) {
      if (line.trim() === "" || /^\s/.test(line)) return;
      skippingFunction = false;
    }

    if (/^when_started\d+\s*\(\s*\)\s*$/.test(line.trim())) return;
    if (/^ws\d+\s*=\s*Thread\s*\(\s*when_started\d+\s*\)\s*$/.test(line.trim())) return;
    kept.push(line);
  });

  return kept.join("\n").trim();
}

function extractPreservedPythonCode(textContent = "") {
  const marker = "#endregion VEXcode Generated Robot Configuration";
  const markerIndex = textContent.indexOf(marker);
  if (markerIndex === -1) return "";

  const robotCode = textContent.slice(markerIndex + marker.length);
  return stripWhenStartedCode(robotCode);
}

function parseIqProjectText(text, fileName, projects) {
  const parsed = JSON.parse(normalizeIqJsonText(text));
  const title = projectTitleFromFileName(fileName, projects);

  return {
    title,
    project: {
      code: "",
      owner: "",
      devices: devicesFromRobotConfig(parsed.robotConfig ?? []),
      stacks: [makeDefaultStack()],
      arrangeBlocks: [],
      importedIqProject: {
        ...IQPYTHON_DEFAULTS,
        ...parsed,
        textContent: undefined,
        robotConfig: undefined,
      },
      preservedPythonCode: extractPreservedPythonCode(parsed.textContent ?? ""),
      uploadedFileName: fileName,
    },
  };
}

function normalizeDevicePythonName(name) {
  return normalizeDeviceName(name);
}

function deviceConstructorLine(device) {
  const name = normalizeDevicePythonName(device.name);
  const firstPort = device.ports?.[0] ?? 1;

  if (device.type === "Motor") {
    return `${name} = Motor(Ports.PORT${firstPort}, ${device.reversed?.[0] ? "True" : "False"})`;
  }

  if (device.type === "Motor Group") {
    const motorLines = (device.ports ?? []).slice(0, 2).map((port, index) => {
      const motorName = `${name}_${index === 0 ? "a" : "b"}`;
      return `${motorName} = Motor(Ports.PORT${port}, ${device.reversed?.[index] ? "True" : "False"})`;
    });
    const motorNames = (device.ports ?? []).slice(0, 2).map((_, index) => `${name}_${index === 0 ? "a" : "b"}`);
    return [...motorLines, `${name} = MotorGroup(${motorNames.join(", ")})`].join("\n");
  }

  const pythonClass = DEVICE_PYTHON_CLASSES[device.type];
  if (!pythonClass) return "";
  return `${name} = ${pythonClass}(Ports.PORT${firstPort})`;
}

function buildDevicePython(devices = []) {
  return devices.map(deviceConstructorLine).filter(Boolean).join("\n");
}

function needsOpticalHelper(devices = []) {
  return devices.some((device) => device.type === "Optical");
}

function buildOpticalHelper(devices = []) {
  if (!needsOpticalHelper(devices)) return "";

  return `
# Color to String Helper
def convert_color_to_string(col):
    if col == Color.RED:
        return "red"
    if col == Color.GREEN:
        return "green"
    if col == Color.BLUE:
        return "blue"
    if col == Color.WHITE:
        return "white"
    if col == Color.YELLOW:
        return "yellow"
    if col == Color.ORANGE:
        return "orange"
    if col == Color.PURPLE:
        return "purple"
    if col == Color.CYAN:
        return "cyan"
    if col == Color.BLACK:
        return "black"
    if col == Color.TRANSPARENT:
        return "transparent"
    return ""
`;
}

function robotConfigForDevice(device) {
  const customName = true;

  if (device.type === "Motor") {
    return {
      port: device.ports ?? [],
      name: device.name,
      customName,
      deviceType: "Motor",
      deviceClass: "motor",
      setting: {
        reversed: String(Boolean(device.reversed?.[0])),
        fwd: device.directionLabels?.forward ?? "forward",
        rev: device.directionLabels?.reverse ?? "reverse",
      },
      triportSourcePort: 22,
    };
  }

  if (device.type === "Motor Group") {
    return {
      port: device.ports ?? [],
      name: device.name,
      customName,
      deviceType: "MotorGroup",
      deviceClass: "motor_group",
      setting: {
        reversed: (device.reversed ?? []).map((value) => String(Boolean(value))),
        fwd: device.directionLabels?.forward ?? "forward",
        rev: device.directionLabels?.reverse ?? "reverse",
      },
      triportSourcePort: 22,
    };
  }

  return {
    port: device.ports ?? [],
    name: device.name,
    customName,
    deviceType: device.type,
    deviceClass: device.className,
    setting: {},
    ...(device.type === "Optical" ? {} : { triportSourcePort: 22 }),
  };
}

function buildIqPythonTextContent(project) {
  const devices = getDevices(project);
  const generatedCode = buildProjectPython(getProjectStacks(project));
  const preservedCode = project.preservedPythonCode?.trim();

  return [
    "#region VEXcode Generated Robot Configuration",
    "from vex import *",
    "import urandom",
    "import math",
    "",
    "# Brain should be defined by default",
    "brain=Brain()",
    "",
    "# Robot configuration code",
    "brain_inertial = Inertial()",
    buildDevicePython(devices),
    "",
    "# generating and setting random seed",
    "def initializeRandomSeed():",
    "    wait(100, MSEC)",
    "    xaxis = brain_inertial.acceleration(XAXIS) * 1000",
    "    yaxis = brain_inertial.acceleration(YAXIS) * 1000",
    "    zaxis = brain_inertial.acceleration(ZAXIS) * 1000",
    "    systemTime = brain.timer.system() * 100",
    "    urandom.seed(int(xaxis + yaxis + zaxis + systemTime))",
    "",
    "# Initialize random seed",
    "initializeRandomSeed()",
    buildOpticalHelper(devices),
    "#endregion VEXcode Generated Robot Configuration",
    "",
    generatedCode,
    preservedCode ? `\n${preservedCode}` : "",
  ]
    .filter((section) => section !== "")
    .join("\n")
    .replace(/\n{4,}/g, "\n\n\n");
}

function buildIqPythonJson(project) {
  const imported = project.importedIqProject ?? {};

  return {
    ...IQPYTHON_DEFAULTS,
    ...imported,
    textContent: buildIqPythonTextContent(project),
    textLanguage: "python",
    robotConfig: getDevices(project).map(robotConfigForDevice),
    mode: "Text",
    hardwareTarget: "brain",
    platform: "IQ",
    target: "Physical",
  };
}

function downloadTextFile(fileName, text) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function updateBlockTree(blocks, instanceId, updater) {
  return blocks.map((block) => {
    if (block.instanceId === instanceId) return updater(block);

    return {
      ...block,
      condition:
        block.condition?.instanceId === instanceId
          ? updater(block.condition)
          : block.condition,
      valueBlocks: Object.fromEntries(
        Object.entries(block.valueBlocks ?? {}).map(([key, valueBlock]) => [
          key,
          updateBlockTree([valueBlock], instanceId, updater)[0],
        ])
      ),
      socketBlocks: Object.fromEntries(
        Object.entries(block.socketBlocks ?? {}).map(([key, socketBlock]) => [
          key,
          updateBlockTree([socketBlock], instanceId, updater)[0],
        ])
      ),
      children: updateBlockTree(block.children ?? [], instanceId, updater),
      elseIfBranches: (block.elseIfBranches ?? []).map((branch) => ({
        ...branch,
        condition:
          branch.condition?.instanceId === instanceId
            ? updater(branch.condition)
            : branch.condition
            ? updateBlockTree([branch.condition], instanceId, updater)[0]
            : null,
        children: updateBlockTree(branch.children ?? [], instanceId, updater),
      })),
      elseChildren: updateBlockTree(block.elseChildren ?? [], instanceId, updater),
    };
  });
}

function removeBlockFromTree(blocks, instanceId) {
  return blocks
    .filter((block) => block.instanceId !== instanceId)
    .map((block) => ({
      ...block,
      condition:
        block.condition?.instanceId === instanceId ? null : block.condition,
      valueBlocks: Object.fromEntries(
        Object.entries(block.valueBlocks ?? {})
          .filter(([, valueBlock]) => valueBlock?.instanceId !== instanceId)
          .map(([key, valueBlock]) => [
            key,
            removeBlockFromTree([valueBlock], instanceId)[0],
          ])
          .filter(([, valueBlock]) => Boolean(valueBlock)
        )
      ),
      socketBlocks: Object.fromEntries(
        Object.entries(block.socketBlocks ?? {})
          .filter(([, socketBlock]) => socketBlock?.instanceId !== instanceId)
          .map(([key, socketBlock]) => [
            key,
            removeBlockFromTree([socketBlock], instanceId)[0],
          ])
          .filter(([, socketBlock]) => Boolean(socketBlock)
        )
      ),
      children: removeBlockFromTree(block.children ?? [], instanceId),
      elseIfBranches: (block.elseIfBranches ?? []).map((branch) => ({
        ...branch,
        condition:
          branch.condition?.instanceId === instanceId ? null : branch.condition,
        children: removeBlockFromTree(branch.children ?? [], instanceId),
      })),
      elseChildren: removeBlockFromTree(block.elseChildren ?? [], instanceId),
    }));
}

function findBlockInTree(blocks, instanceId) {
  for (const block of blocks) {
    if (block.instanceId === instanceId) return block;
    if (block.condition?.instanceId === instanceId) return block.condition;

    for (const valueBlock of Object.values(block.valueBlocks ?? {})) {
      if (valueBlock?.instanceId === instanceId) return valueBlock;

      const nestedValueBlock = findBlockInTree([valueBlock], instanceId);
      if (nestedValueBlock) return nestedValueBlock;
    }

    for (const socketBlock of Object.values(block.socketBlocks ?? {})) {
      if (socketBlock?.instanceId === instanceId) return socketBlock;

      const nestedSocketBlock = findBlockInTree([socketBlock], instanceId);
      if (nestedSocketBlock) return nestedSocketBlock;
    }

    const child = findBlockInTree(block.children ?? [], instanceId);
    if (child) return child;

    for (const branch of block.elseIfBranches ?? []) {
      if (branch.condition?.instanceId === instanceId) return branch.condition;

      const branchCondition = branch.condition
        ? findBlockInTree([branch.condition], instanceId)
        : null;
      if (branchCondition) return branchCondition;

      const branchChild = findBlockInTree(branch.children ?? [], instanceId);
      if (branchChild) return branchChild;
    }

    const elseChild = findBlockInTree(block.elseChildren ?? [], instanceId);
    if (elseChild) return elseChild;
  }

  return null;
}

function collectCustomBlockIdsFromTree(blocks) {
  const ids = new Set();

  function visit(block) {
    if (!block) return;

    if (block.customBlockId) ids.add(block.customBlockId);
    if (block.condition) visit(block.condition);

    Object.values(block.valueBlocks ?? {}).forEach(visit);
    Object.values(block.socketBlocks ?? {}).forEach(visit);
    (block.children ?? []).forEach(visit);

    (block.elseIfBranches ?? []).forEach((branch) => {
      visit(branch.condition);
      (branch.children ?? []).forEach(visit);
    });

    (block.elseChildren ?? []).forEach(visit);
  }

  blocks.forEach(visit);
  return Array.from(ids);
}

function cloneCustomBlockDefinition(customBlock) {
  return {
    ...customBlock,
    items: (customBlock.items ?? []).map((item) => ({ ...item })),
  };
}

function customBlockSignature(customBlock) {
  return customBlockFunctionName(customBlock);
}

function mergeCustomBlockDefinitions(existingCustomBlocks = [], incomingCustomBlocks = []) {
  const nextCustomBlocks = existingCustomBlocks.map(cloneCustomBlockDefinition);
  const seenIds = new Set(nextCustomBlocks.map((customBlock) => customBlock.id));
  const seenSignatures = new Set(nextCustomBlocks.map(customBlockSignature));

  incomingCustomBlocks.forEach((customBlock) => {
    if (!customBlock?.id) return;

    const signature = customBlockSignature(customBlock);
    if (seenIds.has(customBlock.id) || seenSignatures.has(signature)) return;

    nextCustomBlocks.push(cloneCustomBlockDefinition(customBlock));
    seenIds.add(customBlock.id);
    seenSignatures.add(signature);
  });

  return nextCustomBlocks;
}

function renameDeviceInBlockTree(blocks, oldName, newName) {
  return blocks.map((block) => ({
    ...block,
    fields: Object.fromEntries(
      Object.entries(block.fields ?? {}).map(([key, value]) => [
        key,
        key === "device" && value === oldName ? newName : value,
      ])
    ),
    valueBlocks: Object.fromEntries(
      Object.entries(block.valueBlocks ?? {}).map(([key, valueBlock]) => [
        key,
        renameDeviceInBlockTree([valueBlock], oldName, newName)[0],
      ])
    ),
    socketBlocks: Object.fromEntries(
      Object.entries(block.socketBlocks ?? {}).map(([key, socketBlock]) => [
        key,
        renameDeviceInBlockTree([socketBlock], oldName, newName)[0],
      ])
    ),
    children: renameDeviceInBlockTree(block.children ?? [], oldName, newName),
    elseIfBranches: (block.elseIfBranches ?? []).map((branch) => ({
      ...branch,
      condition: branch.condition
        ? renameDeviceInBlockTree([branch.condition], oldName, newName)[0]
        : null,
      children: renameDeviceInBlockTree(branch.children ?? [], oldName, newName),
    })),
    elseChildren: renameDeviceInBlockTree(block.elseChildren ?? [], oldName, newName),
  }));
}

function insertBlockAfterTarget(blocks, targetId, insertedBlock) {
  let inserted = false;

  function visit(items) {
    const next = [];

    items.forEach((block) => {
      const nextBlock = {
        ...block,
        children: visit(block.children ?? []),
        elseIfBranches: (block.elseIfBranches ?? []).map((branch) => ({
          ...branch,
          children: visit(branch.children ?? []),
        })),
        elseChildren: visit(block.elseChildren ?? []),
      };

      next.push(nextBlock);

      if (block.instanceId === targetId) {
        next.push(insertedBlock);
        inserted = true;
      }
    });

    return next;
  }

  return { blocks: visit(blocks), inserted };
}

function updateStacksBlockTree(stacks, instanceId, updater) {
  return stacks.map((stack) => ({
    ...stack,
    blocks: updateBlockTree(stack.blocks ?? [], instanceId, updater),
  }));
}

function removeBlockFromStacks(stacks, instanceId) {
  return stacks.map((stack) => ({
    ...stack,
    blocks: removeBlockFromTree(stack.blocks ?? [], instanceId),
  }));
}

function findBlockInStacks(stacks, instanceId) {
  return findBlockInTree(stacks.flatMap((stack) => stack.blocks ?? []), instanceId);
}

function insertBlockAfterTargetInStacks(stacks, targetId, insertedBlock) {
  let inserted = false;
  const nextStacks = stacks.map((stack) => {
    const result = insertBlockAfterTarget(stack.blocks ?? [], targetId, insertedBlock);
    if (result.inserted) inserted = true;
    return { ...stack, blocks: result.blocks };
  });

  return { stacks: nextStacks, inserted };
}

function addBlockToStack(stacks, stackId, block) {
  return stacks.map((stack) =>
    stack.id === stackId
      ? { ...stack, blocks: [...(stack.blocks ?? []), block] }
      : stack
  );
}

function removeBlockFromWorkspace(stacks, arrangeBlocks, instanceId) {
  return {
    stacks: removeBlockFromStacks(stacks, instanceId),
    arrangeBlocks: removeBlockFromTree(arrangeBlocks, instanceId),
  };
}

function estimateBlockWidth(block) {
  if (!block) return 160;

  const partWidth = (part) => {
    if (part.type === "socket") return 72;
    if (part.type === "input") return 78;
    if (part.type === "select") return 110;
    if (part.type === "arrow") return 28;
    return Math.max(36, String(part.value ?? "").length * 9 + 16);
  };

  const ownWidth = getDisplayParts(block).reduce((total, part) => total + partWidth(part), 44);
  const childWidth = Math.max(
    0,
    ...(block.children ?? []).map(estimateBlockWidth),
    ...(block.elseIfBranches ?? []).flatMap((branch) => [
      estimateBlockWidth(branch.condition),
      ...(branch.children ?? []).map(estimateBlockWidth),
    ]),
    ...(block.elseChildren ?? []).map(estimateBlockWidth)
  );
  const valueWidth = Math.max(
    0,
    ...Object.values(block.valueBlocks ?? {}).map(estimateBlockWidth),
    ...Object.values(block.socketBlocks ?? {}).map(estimateBlockWidth)
  );

  return Math.ceil(Math.max(ownWidth, childWidth + 72, valueWidth + 44));
}

function estimateStackWidth(stack) {
  return Math.max(310, ...(stack.blocks ?? []).map(estimateBlockWidth)) + 40;
}

function cloneBlockInstance(block) {
  return {
    ...block,
    instanceId: `${block.id}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}`,
    condition: block.condition ? cloneBlockInstance(block.condition) : null,
    valueBlocks: Object.fromEntries(
      Object.entries(block.valueBlocks ?? {}).map(([key, valueBlock]) => [
        key,
        cloneBlockInstance(valueBlock),
      ])
    ),
    socketBlocks: Object.fromEntries(
      Object.entries(block.socketBlocks ?? {}).map(([key, socketBlock]) => [
        key,
        cloneBlockInstance(socketBlock),
      ])
    ),
    children: (block.children ?? []).map(cloneBlockInstance),
    elseIfBranches: (block.elseIfBranches ?? []).map((branch) => ({
      ...branch,
      condition: branch.condition ? cloneBlockInstance(branch.condition) : null,
      children: (branch.children ?? []).map(cloneBlockInstance),
    })),
    elseChildren: (block.elseChildren ?? []).map(cloneBlockInstance),
  };
}


export { BLOCK_COLORS, blockText, blockInput, blockSelect, blockSocket, blockArrow, blockArgument, EXPANDABLE_WAIT_BLOCK_IDS, BLOCK_LIBRARY, BLOCK_CATEGORIES, DEVICE_TYPES, EDITOR_PANEL_TOOLS, getDeviceType, getDevices, makeDeviceName, getUsedPorts, getDeviceOptions, getDeviceByName, getMotionDirectionOptions, deviceGroupForBlock, deviceGroupsForName, getPartDeviceGroups, blockDeviceGroups, blockVisibleForDevices, deviceShortLabel, makeBlockInstance, makeDefaultStarterBlock, makeDefaultStack, getProjectStacks, getProjectArrangeBlocks, makeVariableBlock, slugifyIdentifier, customBlockFunctionName, customArgKey, customBlockParts, makeCustomDefinitionBlock, makeCustomCallBlock, makeCustomArgumentBlock, canonicalBlockParts, syncBlockPartsToDevices, syncRenderedBlockToDevices, getBlockLibrary, blockDefaultExpanded, isBlockExpanded, getDisplayParts, canLiveOnCanvas, canLiveInArrange, canLiveInStack, canLiveInSocket, normalizeDeviceName, toPythonConstant, toSoundConstant, toNoteDurationConstant, toNoteNumber, toNoteMilliseconds, toPrecisionDigit, toConsoleColorCode, toControllerEnabled, formatMathFunction, toFontConstant, toControllerButton, toBrainButtonProperty, toPythonOperator, toDisplayOperator, toMotionDirectionValue, getSocketBlock, customBlockArgsFromParts, customBlockCallArgs, formatTemplate, indentLines, buildBlockCode, buildIndentedBlockBody, GENERATED_GLOBALS, buildEventStackCode, buildProjectPython, IQPYTHON_DEFAULTS, DEVICE_CONFIG_CLASS_TO_TYPE, DEVICE_PYTHON_CLASSES, sanitizeProjectFileName, projectTitleFromFileName, normalizeIqJsonText, deviceTypeFromRobotConfig, devicesFromRobotConfig, stripWhenStartedCode, extractPreservedPythonCode, parseIqProjectText, normalizeDevicePythonName, deviceConstructorLine, buildDevicePython, needsOpticalHelper, buildOpticalHelper, robotConfigForDevice, buildIqPythonTextContent, buildIqPythonJson, downloadTextFile, updateBlockTree, removeBlockFromTree, findBlockInTree, collectCustomBlockIdsFromTree, cloneCustomBlockDefinition, customBlockSignature, mergeCustomBlockDefinitions, renameDeviceInBlockTree, insertBlockAfterTarget, updateStacksBlockTree, removeBlockFromStacks, findBlockInStacks, insertBlockAfterTargetInStacks, addBlockToStack, removeBlockFromWorkspace, estimateBlockWidth, estimateStackWidth, cloneBlockInstance };
