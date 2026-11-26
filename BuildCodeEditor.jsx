import { useEffect, useRef, useState } from "react";
import { watchCodeLibraries, saveCodeLibrary } from "./codeLibraries";
import { BLOCK_COLORS, blockText, blockInput, blockSelect, blockSocket, blockArrow, blockArgument, EXPANDABLE_WAIT_BLOCK_IDS, BLOCK_LIBRARY, BLOCK_CATEGORIES, DEVICE_TYPES, EDITOR_PANEL_TOOLS, getDeviceType, getDevices, makeDeviceName, getUsedPorts, getDeviceOptions, getDeviceByName, getMotionDirectionOptions, deviceGroupForBlock, deviceGroupsForName, getPartDeviceGroups, blockDeviceGroups, blockVisibleForDevices, deviceShortLabel, makeBlockInstance, makeDefaultStarterBlock, makeDefaultStack, getProjectStacks, getProjectArrangeBlocks, makeVariableBlock, slugifyIdentifier, customBlockFunctionName, customArgKey, customBlockParts, makeCustomDefinitionBlock, makeCustomCallBlock, makeCustomArgumentBlock, canonicalBlockParts, syncBlockPartsToDevices, syncRenderedBlockToDevices, getBlockLibrary, blockDefaultExpanded, isBlockExpanded, getDisplayParts, canLiveOnCanvas, canLiveInArrange, canLiveInStack, canLiveInSocket, normalizeDeviceName, toPythonConstant, toSoundConstant, toNoteDurationConstant, toNoteNumber, toNoteMilliseconds, toPrecisionDigit, toConsoleColorCode, toControllerEnabled, formatMathFunction, toFontConstant, toControllerButton, toBrainButtonProperty, toPythonOperator, toDisplayOperator, toMotionDirectionValue, getSocketBlock, customBlockArgsFromParts, customBlockCallArgs, formatTemplate, indentLines, buildBlockCode, buildIndentedBlockBody, GENERATED_GLOBALS, buildEventStackCode, buildProjectPython, IQPYTHON_DEFAULTS, DEVICE_CONFIG_CLASS_TO_TYPE, DEVICE_PYTHON_CLASSES, sanitizeProjectFileName, projectTitleFromFileName, normalizeIqJsonText, deviceTypeFromRobotConfig, devicesFromRobotConfig, stripWhenStartedCode, extractPreservedPythonCode, parseIqProjectText, normalizeDevicePythonName, deviceConstructorLine, buildDevicePython, needsOpticalHelper, buildOpticalHelper, robotConfigForDevice, buildIqPythonTextContent, buildIqPythonJson, downloadTextFile, updateBlockTree, removeBlockFromTree, findBlockInTree, collectCustomBlockIdsFromTree, cloneCustomBlockDefinition, customBlockSignature, mergeCustomBlockDefinitions, renameDeviceInBlockTree, insertBlockAfterTarget, updateStacksBlockTree, removeBlockFromStacks, findBlockInStacks, insertBlockAfterTargetInStacks, addBlockToStack, removeBlockFromWorkspace, estimateBlockWidth, estimateStackWidth, cloneBlockInstance } from "./granolaCodeModel";
import "./BuildCodeEditor.css";
function BlockPart({
  block,
  part,
  devices,
  onFieldChange,
  onSocketDrop,
  onValueDrop,
  onPendingSocket,
  onPendingValue,
  selectedBlockId,
  onSelect,
}) {
  const value = part.key ? block.fields?.[part.key] ?? part.value : part.value;

  if (part.type === "input") {
    const valueBlock = block.valueBlocks?.[part.key];
    const socketType = part.inputMode === "numeric" ? "number" : "value";

    return (
      <span
        className={`valueSocket ${valueBlock ? "filled" : ""}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onValueDrop?.(block.instanceId, part.key, socketType, e);
        }}
        onClick={(e) => {
          e.stopPropagation();
          onPendingValue?.(block.instanceId, part.key, socketType);
        }}
      >
        {valueBlock ? (
          <VexBlockShape
            block={valueBlock}
            devices={devices}
            className="socketBlock valueSocketBlock"
            draggable
            selectedBlockId={selectedBlockId}
            onSelect={onSelect}
            onFieldChange={onFieldChange}
            onSocketDrop={onSocketDrop}
            onValueDrop={onValueDrop}
            onDragStart={(e) => {
              e.dataTransfer.setData("editor-block-id", valueBlock.instanceId);
              e.dataTransfer.setData("drag-shape", valueBlock.shape ?? "reporter");
              e.dataTransfer.effectAllowed = "move";
              e.stopPropagation();
            }}
          />
        ) : (
          <input
            className="blockInput"
            inputMode={part.inputMode === "numeric" ? "decimal" : "text"}
            value={value}
            onChange={(e) =>
              onFieldChange?.(block.instanceId, part.key, e.target.value)
            }
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onDragStart={(e) => e.stopPropagation()}
          />
        )}
      </span>
    );
  }

  if (part.type === "select") {
    const isMotionDirectionSelect = part.key === "direction" && block.category === "Motion";
    const optionEntries =
      isMotionDirectionSelect
        ? getMotionDirectionOptions(devices ?? [], block)
        : (part.key === "device"
            ? getDeviceOptions(devices ?? [], block.fields?.[part.key] ?? part.value, getPartDeviceGroups(part, block))
            : part.options ?? [part.value]
          ).map((option) => ({ value: option, label: option }));
    const options = optionEntries.map((option) => option.value);
    const currentValue =
      ["operator", "firstOperator", "secondOperator"].includes(part.key)
        ? toDisplayOperator(value)
        : isMotionDirectionSelect
          ? toMotionDirectionValue(optionEntries, value)
        : value;
    const selectedValue =
      options.find((option) => option === currentValue) ?? options[0] ?? currentValue;
    const selectedDisplayValue = isMotionDirectionSelect
      ? optionEntries.find((option) => option.value === selectedValue)?.label ?? selectedValue
      : selectedValue;

    return (
      <select
        className="blockSelect"
        value={selectedDisplayValue}
        onChange={(e) => {
          const nextValue = isMotionDirectionSelect
            ? optionEntries.find((option) => option.label === e.target.value)?.value ?? e.target.value
            : e.target.value;

          onFieldChange?.(block.instanceId, part.key, nextValue);
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onDragStart={(e) => e.stopPropagation()}
      >
        {optionEntries.map((option) => (
          <option key={option.value} value={isMotionDirectionSelect ? option.label : option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  if (part.type === "argument") {
    return (
      <span className={`definitionArgument ${part.shape === "boolean" ? "boolean" : ""}`}>
        {part.label}
      </span>
    );
  }

  if (part.type === "arrow") {
    const open = isBlockExpanded(block);

    return (
      <button
        type="button"
        className={`blockArrow ${open ? "open" : ""}`}
        aria-label={open ? "Collapse block" : "Expand block"}
        onClick={(e) => {
          e.stopPropagation();
          onFieldChange?.(block.instanceId, "expanded", open ? "closed" : "open");
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onDragStart={(e) => e.stopPropagation()}
      />
    );
  }

  if (part.type === "socket") {
    const socketBlock = getSocketBlock(block, part.key);

    return (
      <div
        className={`booleanSocket ${socketBlock ? "filled" : ""}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSocketDrop?.(block.instanceId, part.key, part.value, e);
        }}
        onClick={(e) => {
          e.stopPropagation();
          onPendingSocket?.(block.instanceId, part.key, part.value);
        }}
      >
        {socketBlock && (
          <VexBlockShape
            block={socketBlock}
            devices={devices}
            className="socketBlock"
            draggable
            onFieldChange={onFieldChange}
            onSocketDrop={onSocketDrop}
            onValueDrop={onValueDrop}
            onPendingSocket={onPendingSocket}
            onPendingValue={onPendingValue}
            selectedBlockId={selectedBlockId}
            onSelect={onSelect}
            onDragStart={(e) => {
              e.dataTransfer.setData("editor-block-id", socketBlock.instanceId);
              e.dataTransfer.setData("drag-shape", socketBlock.shape ?? "boolean");
              e.dataTransfer.effectAllowed = "move";
              e.stopPropagation();
            }}
          />
        )}
      </div>
    );
  }

  return <span>{part.value}</span>;
}

function StackDropZone({ targetId, onDropOnBlock }) {
  if (!onDropOnBlock) return null;

  return (
    <div
      className="stackDropZone"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDropOnBlock(targetId, e);
      }}
      aria-hidden="true"
    />
  );
}

function ElseIfConditionSocket({
  block,
  branchIndex,
  devices,
  selectedBlockId,
  onSelect,
  onFieldChange,
  onSocketDrop,
  onValueDrop,
  onPendingSocket,
  onPendingValue,
  onElseIfSocketDrop,
  onPendingElseIfSocket,
}) {
  const socketBlock = block.elseIfBranches?.[branchIndex]?.condition ?? null;

  return (
    <div
      className={`booleanSocket ${socketBlock ? "filled" : ""}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onElseIfSocketDrop?.(block.instanceId, branchIndex, e);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onPendingElseIfSocket?.(block.instanceId, branchIndex);
      }}
    >
      {socketBlock && (
        <VexBlockShape
          block={socketBlock}
          devices={devices}
          className="socketBlock"
          draggable
          onFieldChange={onFieldChange}
          onSocketDrop={onSocketDrop}
          onValueDrop={onValueDrop}
          onPendingSocket={onPendingSocket}
          onPendingValue={onPendingValue}
          onElseIfSocketDrop={onElseIfSocketDrop}
          onPendingElseIfSocket={onPendingElseIfSocket}
          selectedBlockId={selectedBlockId}
          onSelect={onSelect}
          onDragStart={(e) => {
            e.dataTransfer.setData("editor-block-id", socketBlock.instanceId);
            e.dataTransfer.setData("drag-shape", socketBlock.shape ?? "boolean");
            e.dataTransfer.effectAllowed = "move";
            e.stopPropagation();
          }}
        />
      )}
    </div>
  );
}

function VexBlockShape({
  block,
  devices,
  className = "",
  draggable = false,
  onDragStart,
  onDropOnBlock,
  onDropInChildren,
  onDropInElseChildren,
  onFieldChange,
  onSocketDrop,
  onValueDrop,
  onPendingSocket,
  onPendingValue,
  onPendingChildren,
  onPendingElseChildren,
  onElseIfSocketDrop,
  onPendingElseIfSocket,
  onDropInElseIfChildren,
  onPendingElseIfChildren,
  onAddElseIf,
  onRemoveElseIf,
  onSelect,
  selectedBlockId,
}) {
  const parts = getDisplayParts(block);
  const shapeClass = `shape-${block.shape ?? "stack"}`;
  const isSelected = Boolean(selectedBlockId && block.instanceId && selectedBlockId === block.instanceId);
  const isIfElseBlock = block.controlType === "ifElse";

  return (
    <div
      role="button"
      tabIndex={0}
      className={`vexBlock ${shapeClass} ${isIfElseBlock ? "ifElseBlock" : ""} ${className} ${
        isSelected ? "selectedBlock" : ""
      }`}
      draggable={draggable}
      style={{ "--block-color": block.color }}
      onDragStart={onDragStart}
      onClick={(e) => {
        if (!onSelect) return;

        e.stopPropagation();
        onSelect(block.instanceId);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.(block.instanceId);
        }
      }}
      onDragOver={(e) => {
        if (onDropOnBlock) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!onDropOnBlock) return;
        e.preventDefault();
        e.stopPropagation();

        if (block.shape === "c" && block.controlType !== "ifElse" && onDropInChildren) {
          const rect = e.currentTarget.getBoundingClientRect();
          const y = e.clientY - rect.top;

          if (y > 46) {
            if (block.controlType === "ifElse" && y > rect.height * 0.55) {
              onDropInElseChildren?.(block.instanceId, e);
            } else {
              onDropInChildren(block.instanceId, e);
            }
            return;
          }
        }

        onDropOnBlock(block.instanceId, e);
      }}
    >
      <div className="blockContent">
        {parts.map((part, index) => (
          <BlockPart
            key={`${part.type}-${part.value}-${index}`}
            block={block}
            part={part}
            devices={devices}
            onFieldChange={onFieldChange}
            onSocketDrop={onSocketDrop}
            onValueDrop={onValueDrop}
            onPendingSocket={onPendingSocket}
            onPendingValue={onPendingValue}
            selectedBlockId={selectedBlockId}
            onSelect={onSelect}
          />
        ))}
        {block.controlType === "ifElse" && (
          <span className="ifElseControls" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="branchControlButton"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onAddElseIf?.(block.instanceId);
              }}
              title="Add else if"
            >
              +
            </button>
            <button
              type="button"
              className="branchControlButton"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRemoveElseIf?.(block.instanceId);
              }}
              title="Remove else if"
              disabled={(block.elseIfBranches ?? []).length === 0}
            >
              -
            </button>
          </span>
        )}
      </div>
      {block.shape === "c" && (
        <div
          className="cSlot"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDropInChildren?.(block.instanceId, e);
          }}
          onClick={(e) => {
            e.stopPropagation();
            onPendingChildren?.(block.instanceId);
          }}
        >
          {(block.children ?? []).map((child) => (
            <div className="stackItem nestedStackItem" key={child.instanceId}>
            <VexBlockShape
              key={child.instanceId}
              block={child}
              devices={devices}
              className="editorBlock nestedBlock"
              draggable
              selectedBlockId={selectedBlockId}
              onSelect={onSelect}
              onFieldChange={onFieldChange}
              onSocketDrop={onSocketDrop}
              onValueDrop={onValueDrop}
              onPendingSocket={onPendingSocket}
              onPendingValue={onPendingValue}
              onPendingChildren={onPendingChildren}
              onPendingElseChildren={onPendingElseChildren}
              onElseIfSocketDrop={onElseIfSocketDrop}
              onPendingElseIfSocket={onPendingElseIfSocket}
              onDropInElseIfChildren={onDropInElseIfChildren}
              onPendingElseIfChildren={onPendingElseIfChildren}
              onAddElseIf={onAddElseIf}
              onRemoveElseIf={onRemoveElseIf}
              onDropOnBlock={onDropOnBlock}
              onDropInChildren={onDropInChildren}
              onDropInElseChildren={onDropInElseChildren}
              onDragStart={(e) => {
                e.dataTransfer.setData("editor-block-id", child.instanceId);
                e.dataTransfer.setData("drag-shape", child.shape ?? "stack");
                e.dataTransfer.effectAllowed = "move";
                e.stopPropagation();
              }}
            />
            <StackDropZone
              targetId={child.instanceId}
              onDropOnBlock={onDropOnBlock}
            />
            </div>
          ))}
          {(block.children ?? []).length === 0 && (
            <span className="emptySlotText">drop blocks here</span>
          )}
        </div>
      )}
      {block.controlType === "ifElse" && (
        <>
          {(block.elseIfBranches ?? []).map((branch, branchIndex) => (
            <div className="elseIfBranch" key={`${block.instanceId}-elseif-${branchIndex}`}>
              <div className="elseLabel elseIfLabel">
                <span>else if</span>
                <ElseIfConditionSocket
                  block={block}
                  branchIndex={branchIndex}
                  devices={devices}
                  selectedBlockId={selectedBlockId}
                  onSelect={onSelect}
                  onFieldChange={onFieldChange}
                  onSocketDrop={onSocketDrop}
                  onValueDrop={onValueDrop}
                  onPendingSocket={onPendingSocket}
                  onPendingValue={onPendingValue}
                  onElseIfSocketDrop={onElseIfSocketDrop}
                  onPendingElseIfSocket={onPendingElseIfSocket}
                />
              </div>
              <div
                className="cSlot elseSlot"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onDropInElseIfChildren?.(block.instanceId, branchIndex, e);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onPendingElseIfChildren?.(block.instanceId, branchIndex);
                }}
              >
                {(branch.children ?? []).map((child) => (
                  <div className="stackItem nestedStackItem" key={child.instanceId}>
                    <VexBlockShape
                      block={child}
                      devices={devices}
                      className="editorBlock nestedBlock"
                      draggable
                      selectedBlockId={selectedBlockId}
                      onSelect={onSelect}
                      onFieldChange={onFieldChange}
                      onSocketDrop={onSocketDrop}
                      onValueDrop={onValueDrop}
                      onPendingSocket={onPendingSocket}
                      onPendingValue={onPendingValue}
                      onPendingChildren={onPendingChildren}
                      onPendingElseChildren={onPendingElseChildren}
                      onElseIfSocketDrop={onElseIfSocketDrop}
                      onPendingElseIfSocket={onPendingElseIfSocket}
                      onDropInElseIfChildren={onDropInElseIfChildren}
                      onPendingElseIfChildren={onPendingElseIfChildren}
                      onAddElseIf={onAddElseIf}
                      onRemoveElseIf={onRemoveElseIf}
                      onDropOnBlock={onDropOnBlock}
                      onDropInChildren={onDropInChildren}
                      onDropInElseChildren={onDropInElseChildren}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("editor-block-id", child.instanceId);
                        e.dataTransfer.setData("drag-shape", child.shape ?? "stack");
                        e.dataTransfer.effectAllowed = "move";
                        e.stopPropagation();
                      }}
                    />
                    <StackDropZone
                      targetId={child.instanceId}
                      onDropOnBlock={onDropOnBlock}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="elseLabel">else</div>
          <div
            className="cSlot elseSlot"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDropInElseChildren?.(block.instanceId, e);
            }}
            onClick={(e) => {
              e.stopPropagation();
              onPendingElseChildren?.(block.instanceId);
            }}
          >
            {(block.elseChildren ?? []).map((child) => (
              <div className="stackItem nestedStackItem" key={child.instanceId}>
                <VexBlockShape
                  block={child}
                  devices={devices}
                  className="editorBlock nestedBlock"
                  draggable
                  selectedBlockId={selectedBlockId}
                  onSelect={onSelect}
                  onFieldChange={onFieldChange}
                  onSocketDrop={onSocketDrop}
                  onValueDrop={onValueDrop}
                  onPendingSocket={onPendingSocket}
                  onPendingValue={onPendingValue}
                  onPendingChildren={onPendingChildren}
                  onPendingElseChildren={onPendingElseChildren}
                  onElseIfSocketDrop={onElseIfSocketDrop}
                  onPendingElseIfSocket={onPendingElseIfSocket}
                  onDropInElseIfChildren={onDropInElseIfChildren}
                  onPendingElseIfChildren={onPendingElseIfChildren}
                  onAddElseIf={onAddElseIf}
                  onRemoveElseIf={onRemoveElseIf}
                  onDropOnBlock={onDropOnBlock}
                  onDropInChildren={onDropInChildren}
                  onDropInElseChildren={onDropInElseChildren}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("editor-block-id", child.instanceId);
                    e.dataTransfer.setData("drag-shape", child.shape ?? "stack");
                    e.dataTransfer.effectAllowed = "move";
                    e.stopPropagation();
                  }}
                />
                <StackDropZone
                  targetId={child.instanceId}
                  onDropOnBlock={onDropOnBlock}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function BlockPalette({
  search = "",
  selectedCategory,
  blockLibrary,
  devices,
  onDropEditorBlock,
  pendingPaletteBlockId,
  onPickBlock,
  onCreateVariable,
  onCreateCustomBlock,
}) {
  const categoryBlocks = blockLibrary.filter(
    (block) =>
      !block.hiddenFromPalette &&
      (search ? (block.name+" "+block.category).toLowerCase().includes(search.toLowerCase()) : block.category === selectedCategory) &&
      blockVisibleForDevices(block, devices)
  );

  return (
    <aside
      className="blockPalette"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const instanceId = e.dataTransfer.getData("editor-block-id");
        if (instanceId) onDropEditorBlock(instanceId);
      }}
    >
      <h2>{search ? "Search results" : selectedCategory}</h2>

      <div className="blockList">
        {selectedCategory === "Logic" && (
          <>
            <button className="makeVariableButton" onClick={onCreateVariable}>
              Make a Variable
            </button>
            <button className="makeVariableButton" onClick={onCreateCustomBlock}>
              Make a Block
            </button>
          </>
        )}

        {categoryBlocks.map((block) => (
          <div
            key={block.id}
            className="paletteBlockWrap"
            onClick={() => onPickBlock(block.id)}
          >
            <VexBlockShape
              block={block}
              devices={devices}
              className={`paletteBlock ${
                pendingPaletteBlockId === block.id ? "pendingPaletteBlock" : ""
              }`}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("palette-block-id", block.id);
                e.dataTransfer.setData("drag-shape", block.shape ?? "stack");
                e.dataTransfer.effectAllowed = "copy";
              }}
            />
          </div>
        ))}

        {categoryBlocks.length === 0 && (
          <p className="emptyPaletteText">No matching blocks. Check the search or configure devices to see their commands.</p>
        )}
      </div>
    </aside>
  );
}

function CodeViewerPanel({ generatedPython }) {
  const lines = (generatedPython || "# Your .iqpython code will appear here").split(
    "\n"
  );

  return (
    <aside className="vexRightPanel">
      <div className="rightPanelHeader">Code Viewer</div>
      <div className="codeViewer">
        {lines.map((line, index) => (
          <div key={`${index}-${line}`} className="codeLine">
            <span className="lineNumber">{index + 1}</span>
            <code>{line || " "}</code>
          </div>
        ))}
      </div>
      <div className="languageTabs">
        <button className="active">Python</button>
      </div>
    </aside>
  );
}

export function DevicesPanel({ project, setProject }) {
  const devices = getDevices(project);
  const [deviceView, setDeviceView] = useState("list");
  const [editingDevice, setEditingDevice] = useState(null);
  const [selectedType, setSelectedType] = useState("Bumper");
  const [selectedPorts, setSelectedPorts] = useState([]);
  const [draftDeviceName, setDraftDeviceName] = useState("");
  const [motorSettings, setMotorSettings] = useState({
    forwardLabel: "forward",
    reverseLabel: "reverse",
    reversed: [false, false],
  });
  const typeInfo = getDeviceType(selectedType);
  const requiredPorts = typeInfo.ports;
  const usedPorts = getUsedPorts(devices, editingDevice?.id ?? "");
  const selectedRealPorts = selectedPorts.filter(Boolean);
  const canAddDevice = requiredPorts === 0 || selectedRealPorts.length === requiredPorts;
  const orderedDevices = [...devices].sort((left, right) => {
    const leftPort = left.ports?.[0] ?? -1;
    const rightPort = right.ports?.[0] ?? -1;

    return leftPort - rightPort || left.name.localeCompare(right.name);
  });

  function startAddDevice() {
    setDeviceView("add");
    setEditingDevice(null);
    setSelectedType("Bumper");
    setSelectedPorts([]);
    setDraftDeviceName("");
    setMotorSettings({
      forwardLabel: "forward",
      reverseLabel: "reverse",
      reversed: [false, false],
    });
  }

  function startConfigureDevice(device) {
    const info = getDeviceType(device.type);
    setDeviceView(device.type === "Motor" || device.type === "Motor Group" ? "motorSettings" : "ports");
    setEditingDevice(device);
    setSelectedType(device.type);
    setSelectedPorts([...(device.ports ?? [])]);
    setDraftDeviceName(device.name);
    setMotorSettings({
      forwardLabel: device.directionLabels?.forward ?? "forward",
      reverseLabel: device.directionLabels?.reverse ?? "reverse",
      reversed: device.reversed ?? Array.from({ length: info.ports }, () => false),
    });
    if (info.ports === 0) setSelectedPorts([]);
  }

  function togglePort(port) {
    if (usedPorts.has(port)) return;

    setSelectedPorts((current) => {
      if (current.includes(port)) return current.filter((item) => item !== port);
      return [...current, port].slice(-requiredPorts);
    });
  }

  function choosePortForMotorSlot(slotIndex, port) {
    if (usedPorts.has(port)) return;

    setSelectedPorts((current) => {
      const next = [...current];
      const duplicateIndex = next.findIndex((item, index) => item === port && index !== slotIndex);
      if (duplicateIndex !== -1) next[duplicateIndex] = null;
      next[slotIndex] = port;
      return next.slice(0, requiredPorts);
    });
  }

  function updateMotorReverse(slotIndex, reversed) {
    setMotorSettings((current) => {
      const nextReversed = [...(current.reversed ?? [])];
      nextReversed[slotIndex] = reversed;
      return { ...current, reversed: nextReversed };
    });
  }

  function addDevice() {
    if (!canAddDevice) return;
    const nextPorts = requiredPorts === 0 ? [] : selectedRealPorts;
    const nextName = draftDeviceName.trim() || makeDeviceName(typeInfo, devices, nextPorts);
    const directionLabels =
      typeInfo.type === "Motor" || typeInfo.type === "Motor Group"
        ? {
            forward: motorSettings.forwardLabel.trim() || "forward",
            reverse: motorSettings.reverseLabel.trim() || "reverse",
          }
        : undefined;
    const reversed =
      typeInfo.type === "Motor" || typeInfo.type === "Motor Group"
        ? (motorSettings.reversed ?? []).slice(0, requiredPorts)
        : undefined;

    if (editingDevice) {
      updateDevice(editingDevice.id, {
        ports: nextPorts,
        name: nextName,
        ...(directionLabels ? { directionLabels } : {}),
        ...(reversed ? { reversed } : {}),
      });
      setEditingDevice(null);
      setDeviceView("list");
      setSelectedPorts([]);
      setDraftDeviceName("");
      return;
    }

    const nextDevice = {
      id: `${typeInfo.type}-${devices.length + 1}-${selectedPorts.join("-")}`,
      type: typeInfo.type,
      name: nextName,
      className: typeInfo.className,
      ports: nextPorts,
      ...(directionLabels ? { directionLabels } : {}),
      ...(reversed ? { reversed } : {}),
    };

    setProject({
      ...project,
      devices: [...devices, nextDevice],
    });
    setSelectedPorts([]);
    setDraftDeviceName("");
    setDeviceView("list");
  }

  function updateDevice(deviceId, patch) {
    const oldDevice = devices.find((device) => device.id === deviceId);
    const nextName = patch.name ?? oldDevice?.name;

    setProject({
      ...project,
      devices: devices.map((device) =>
        device.id === deviceId ? { ...device, ...patch } : device
      ),
      stacks:
        oldDevice?.name && nextName && oldDevice.name !== nextName
          ? getProjectStacks(project).map((stack) => ({
              ...stack,
              blocks: renameDeviceInBlockTree(stack.blocks ?? [], oldDevice.name, nextName),
            }))
          : project.stacks,
      blocks:
        oldDevice?.name && nextName && oldDevice.name !== nextName
          ? renameDeviceInBlockTree(project.blocks ?? [], oldDevice.name, nextName)
          : project.blocks,
    });
  }

  function deleteDevice(deviceId) {
    setProject({
      ...project,
      devices: devices.filter((device) => device.id !== deviceId),
    });
  }

  function headerDevice() {
    if (editingDevice) return editingDevice;
    return {
      type: selectedType,
      name: typeInfo.name,
      className: typeInfo.className,
      ports: selectedPorts,
    };
  }

  const headerInfo = headerDevice();

  return (
    <aside className="vexRightPanel devicesPanel">
      <div className="rightPanelHeader">Devices</div>
      {deviceView === "list" && (
        <div className="deviceListView">
          {orderedDevices.map((device) => (
            <button
              className="configuredDeviceCard"
              key={device.id}
              onClick={() => startConfigureDevice(device)}
            >
              <span className={`deviceIcon deviceIcon-${device.className}`}>
                {deviceShortLabel(device.type)}
              </span>
              <span>{device.name}</span>
              <div className="devicePortBadges">
                {device.ports?.length ? (
                  device.ports.map((port) => (
                    <span key={port}>{port}</span>
                  ))
                ) : (
                  <small>Brain</small>
                )}
              </div>
            </button>
          ))}

          <button className="addDeviceCard" onClick={startAddDevice}>
            <span className="addCircle">+</span>
            <span>Add a device</span>
          </button>
        </div>
      )}

      {deviceView === "add" && (
        <div className="deviceModalCard">
          <h3>Select a device</h3>
          <div className="deviceGrid">
            {DEVICE_TYPES.map((device) => (
              <button
                key={device.type}
                className={`deviceChoice ${selectedType === device.type ? "selected" : ""}`}
                onClick={() => {
                  setSelectedType(device.type);
                  setSelectedPorts(Array.from({ length: device.ports }, () => null));
                  setDraftDeviceName("");
                  setMotorSettings({
                    forwardLabel: "forward",
                    reverseLabel: "reverse",
                    reversed: Array.from({ length: device.ports }, () => false),
                  });
                  setDeviceView(device.type === "Motor" || device.type === "Motor Group" ? "motorSettings" : "ports");
                  setEditingDevice(null);
                }}
              >
                <span className={`deviceGlyph deviceGlyph-${device.className}`}>
                  {deviceShortLabel(device.type)}
                </span>
                <span>{device.type}</span>
              </button>
            ))}
          </div>
          <div className="devicePanelActions">
            <button onClick={() => setDeviceView("list")}>Cancel</button>
            <button disabled>Done</button>
          </div>
        </div>
      )}

      {deviceView === "motorSettings" && (
        <div className="deviceModalCard motorSettingsCard">
          <div className="deviceConfigHeader motorConfigHeader">
            <span className={`deviceIcon deviceIcon-${headerInfo.className}`}>
              {deviceShortLabel(headerInfo.type)}
            </span>
            <input
              value={draftDeviceName}
              placeholder={makeDeviceName(typeInfo, devices, selectedRealPorts)}
              onChange={(event) => {
                setDraftDeviceName(event.target.value);
                if (editingDevice) {
                  setEditingDevice({ ...editingDevice, name: event.target.value });
                }
              }}
            />
            <div className="devicePortBadges">
              {selectedRealPorts.map((port) => (
                <span key={port}>{port}</span>
              ))}
            </div>
          </div>

          <h3>{typeInfo.type === "Motor Group" ? "Motor Group Settings" : "Motor Settings"}</h3>

          <div className="directionNameGrid">
            <input
              value={motorSettings.forwardLabel}
              onChange={(event) =>
                setMotorSettings((current) => ({
                  ...current,
                  forwardLabel: event.target.value,
                }))
              }
              aria-label="Forward direction name"
            />
            <input
              value={motorSettings.reverseLabel}
              onChange={(event) =>
                setMotorSettings((current) => ({
                  ...current,
                  reverseLabel: event.target.value,
                }))
              }
              aria-label="Reverse direction name"
            />
          </div>

          <div className="motorPortRows">
            {Array.from({ length: requiredPorts }, (_, index) => (
              <div className="motorPortRow" key={index}>
                <span className="motorPortLabel">
                  {typeInfo.type === "Motor Group" ? `Motor ${index === 0 ? "A" : "B"}:` : "Motor:"}
                </span>
                <div className="compactPortGrid">
                  {Array.from({ length: 12 }, (_, portIndex) => {
                    const port = portIndex + 1;
                    const selected = selectedPorts[index] === port;
                    const used = usedPorts.has(port);
                    const chosenElsewhere = selectedPorts.some(
                      (item, itemIndex) => item === port && itemIndex !== index
                    );

                    return (
                      <button
                        key={port}
                        className={[
                          selected ? "selected" : "",
                          used || chosenElsewhere ? "used" : "",
                        ].filter(Boolean).join(" ")}
                        onClick={() => choosePortForMotorSlot(index, port)}
                        disabled={used || chosenElsewhere}
                      >
                        {port}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="motorReverseRows">
            {Array.from({ length: requiredPorts }, (_, index) => (
              <div className="motorReverseRow" key={index}>
                <span className="portBadgeSmall">{selectedPorts[index] ?? "-"}</span>
                <span className={!motorSettings.reversed?.[index] ? "activeDirection" : ""}>
                  Normal
                </span>
                <button
                  type="button"
                  className={`reverseSwitch ${motorSettings.reversed?.[index] ? "on" : ""}`}
                  onClick={() => updateMotorReverse(index, !motorSettings.reversed?.[index])}
                  aria-label={`Toggle ${typeInfo.type === "Motor Group" ? `Motor ${index === 0 ? "A" : "B"}` : "Motor"} direction`}
                >
                  <span />
                </button>
                <span className={motorSettings.reversed?.[index] ? "activeDirection" : ""}>
                  Reverse
                </span>
              </div>
            ))}
          </div>

          <div className={`motorDirectionPreview ${
            typeInfo.type === "Motor Group" ? "motorGroupDirectionPreview" : ""
          }`}>
            {Array.from({ length: requiredPorts }, (_, index) => {
              const isReversed = Boolean(motorSettings.reversed?.[index]);
              const positiveLabel = isReversed
                ? motorSettings.reverseLabel || "reverse"
                : motorSettings.forwardLabel || "forward";
              const negativeLabel = isReversed
                ? motorSettings.forwardLabel || "forward"
                : motorSettings.reverseLabel || "reverse";

              return (
                <div className="motorDirectionPreviewRow" key={index}>
                  <span className="portBadgeSmall">{selectedPorts[index] ?? "-"}</span>
                  <div>
                    <span>{positiveLabel}</span>
                    <strong>+</strong>
                  </div>
                  <div>
                    <span>{negativeLabel}</span>
                    <strong>-</strong>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="devicePanelActions">
            <button
              onClick={() => {
                setDeviceView(editingDevice ? "list" : "add");
                setEditingDevice(null);
                setSelectedPorts([]);
                setDraftDeviceName("");
              }}
            >
              &lt; Back
            </button>
            {editingDevice && (
              <button
                onClick={() => {
                  deleteDevice(editingDevice.id);
                  setEditingDevice(null);
                  setDeviceView("list");
                }}
              >
                Delete
              </button>
            )}
            <button
              onClick={() => {
                setEditingDevice(null);
                setSelectedPorts([]);
                setDraftDeviceName("");
                setDeviceView("list");
              }}
            >
              Cancel
            </button>
            <button onClick={addDevice} disabled={!canAddDevice}>Done</button>
          </div>
        </div>
      )}

      {deviceView === "ports" && (
        <div className="deviceModalCard">
          <div className="deviceConfigHeader">
            <span className={`deviceIcon deviceIcon-${headerInfo.className}`}>
              {deviceShortLabel(headerInfo.type)}
            </span>
            {editingDevice ? (
              <input
                value={draftDeviceName}
                onChange={(event) => setDraftDeviceName(event.target.value)}
              />
            ) : (
              <span>{typeInfo.name}</span>
            )}
          </div>
          <h3>{requiredPorts ? "Select a port" : "No port needed"}</h3>
          {requiredPorts > 1 && (
            <p className="portHint">Pick {requiredPorts} ports for this device.</p>
          )}
          <div className="portGrid">
            {Array.from({ length: 12 }, (_, index) => (
              <button
                key={index + 1}
                className={[
                  selectedPorts.includes(index + 1) ? "selected" : "",
                  usedPorts.has(index + 1) ? "used" : "",
                ].filter(Boolean).join(" ")}
                onClick={() => togglePort(index + 1)}
                disabled={requiredPorts === 0 || usedPorts.has(index + 1)}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <div className="devicePanelActions">
            <button
              onClick={() => {
                setDeviceView(editingDevice ? "list" : "add");
                setEditingDevice(null);
                setSelectedPorts([]);
              }}
            >
              &lt; Back
            </button>
            {editingDevice && (
              <button
                onClick={() => {
                  deleteDevice(editingDevice.id);
                  setEditingDevice(null);
                  setDeviceView("list");
                }}
              >
                Delete
              </button>
            )}
            <button
              onClick={() => {
                setEditingDevice(null);
                setSelectedPorts([]);
                setDeviceView("list");
              }}
            >
              Cancel
            </button>
            <button onClick={addDevice} disabled={!canAddDevice}>Done</button>
          </div>
        </div>
      )}
    </aside>
  );
}

function RightPanel({ rightPanel, generatedPython, project, setProject }) {
  if (rightPanel === "devices") {
    return <DevicesPanel project={project} setProject={setProject} />;
  }

  return <CodeViewerPanel generatedPython={generatedPython} />;
}

export default function BlockEditor({
  interactive = true,
  project,
  setProject,
  rightPanel,
  rightPanelOpen,
  user,
  allProjects,
  setAllProjects,
  openProjectTitle,
}) {
  const devices = getDevices(project);
  const stacks = getProjectStacks(project);
  const arrangeBlocks = getProjectArrangeBlocks(project);
  const syncedStacks = stacks.map((stack) => ({
    ...stack,
    blocks: (stack.blocks ?? []).map((block) =>
      syncRenderedBlockToDevices(block, devices)
    ),
  }));
  const syncedArrangeBlocks = arrangeBlocks.map((block) =>
    syncRenderedBlockToDevices(block, devices)
  );
  const activeStackId = project.activeStackId ?? stacks[0]?.id ?? "stack-main";
  const blockLibrary = getBlockLibrary(project);
  const [selectedCategory, setSelectedCategory] = useState("Motion");
  const [selectedBlockId, setSelectedBlockId] = useState("");
  const [pendingPaletteBlockId, setPendingPaletteBlockId] = useState("");
  const [openStackMenuId, setOpenStackMenuId] = useState("");
  const [arrangeOpen, setArrangeOpen] = useState(false);
  const [blockSearch, setBlockSearch] = useState("");
  const [arrangeMenuOpen, setArrangeMenuOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [dependencyPickerOpen, setDependencyPickerOpen] = useState(false);
  const [libraries, setLibraries] = useState([]);
  const [libraryError, setLibraryError] = useState("");
  const [exportingStackId, setExportingStackId] = useState("");
  const [newLibraryName, setNewLibraryName] = useState("");
  const [insertingStackId, setInsertingStackId] = useState("");
  const [customBlockDraft, setCustomBlockDraft] = useState(null);

  function setWorkspace(nextStacks = stacks, nextArrangeBlocks = arrangeBlocks, patch = {}) {
    setProject({
      ...project,
      ...patch,
      stacks: nextStacks,
      blocks: nextStacks[0]?.blocks ?? [],
      arrangeBlocks: nextArrangeBlocks,
    });
  }

  function setStacks(nextStacks, patch = {}) {
    setWorkspace(nextStacks, arrangeBlocks, patch);
  }

  function setArrangeBlocks(nextArrangeBlocks, patch = {}) {
    setWorkspace(stacks, nextArrangeBlocks, patch);
  }

  function createStack() {
    const stackName = window.prompt("Script name");
    if (!stackName?.trim()) return;

    const nextStack = {
      id: `stack-${stacks.length + 1}-${stackName.trim().replace(/\W+/g, "-")}`,
      name: stackName.trim(),
      blocks: [],
    };

    setStacks([...stacks, nextStack], { activeStackId: nextStack.id });
  }

  useEffect(() => {
    const unsubscribe = watchCodeLibraries(user?.uid || "guest",
      (snapshot) => {
        setLibraryError("");
        setLibraries(
          snapshot.docs
            .map((libraryDoc) => ({
              id: libraryDoc.id,
              ...libraryDoc.data(),
            }))
            .sort((left, right) => (left.name ?? "").localeCompare(right.name ?? ""))
        );
      },
      (error) => {
        console.warn("Could not load libraries:", error);
        setLibraries([]);
        setLibraryError(
          "Could not load your local code libraries."
        );
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  function libraryStacks(library) {
    if (library.stacks?.length) return library.stacks;
    return library.stack ? [library.stack] : [];
  }

  function libraryCustomBlocks(library) {
    return library.customBlocks ?? library.customBlockDefinitions ?? [];
  }

  function stackLibraryPayload(stack) {
    const blocks = stack.blocks ?? [];

    return {
      name: stack.name,
      blocks,
      customBlockIds: collectCustomBlockIdsFromTree(blocks),
    };
  }

  function customBlocksForStack(stack) {
    const customBlockIds = new Set(collectCustomBlockIdsFromTree(stack.blocks ?? []));

    return (project.customBlocks ?? [])
      .filter((customBlock) => customBlockIds.has(customBlock.id))
      .map(cloneCustomBlockDefinition);
  }

  function definitionStacksForCustomBlocks(customBlocks, exportedStackId) {
    const customBlockIds = new Set(customBlocks.map((customBlock) => customBlock.id));

    return stacks
      .filter((stack) => stack.id !== exportedStackId)
      .filter((stack) => {
        const firstBlock = stack.blocks?.[0];
        return firstBlock?.customType === "definition" && customBlockIds.has(firstBlock.customBlockId);
      })
      .map(stackLibraryPayload);
  }

  function libraryBundleForStack(stack) {
    const stackPayload = stackLibraryPayload(stack);
    const customBlocks = customBlocksForStack(stack);
    const definitionStacks = definitionStacksForCustomBlocks(customBlocks, stack.id);
    const payloads = [stackPayload];
    const seenKeys = new Set([`${stackPayload.name}:${stackPayload.customBlockIds?.join(",")}`]);

    definitionStacks.forEach((definitionStack) => {
      const key = `${definitionStack.name}:${definitionStack.customBlockIds?.join(",")}`;
      if (seenKeys.has(key)) return;
      payloads.push(definitionStack);
      seenKeys.add(key);
    });

    return { stackPayload, stacks: payloads, customBlocks };
  }

  function openExportLibraryPage(stackId) {
    const stack = stacks.find((item) => item.id === stackId);
    if (!stack) return;
    setDependencyPickerOpen(false);
    setPlusMenuOpen(false);
    setOpenStackMenuId("");
    setExportingStackId(stackId);
    setNewLibraryName(stack.name);
  }

  async function exportStackToNewLibrary() {
    const stack = stacks.find((item) => item.id === exportingStackId);
    if (!stack || !newLibraryName.trim()) return;

    const libraryBundle = libraryBundleForStack(stack);
    try {
      await saveCodeLibrary(user?.uid || "guest", null, {
        name: newLibraryName.trim(),
        description: `GranolaCode library by ${user?.email ?? "unknown"}`,
        stacks: libraryBundle.stacks,
        stack: libraryBundle.stackPayload,
        customBlocks: libraryBundle.customBlocks,
        ownerUid: user?.uid ?? "",
        ownerEmail: user?.email ?? "",
      });
      setLibraryError("");
      setExportingStackId("");
      setNewLibraryName("");
    } catch (error) {
      console.warn("Could not export library:", error);
      setLibraryError(
        "Could not save the code library. Browser storage may be full."
      );
    }
  }

  async function exportStackToExistingLibrary(library) {
    const stack = stacks.find((item) => item.id === exportingStackId);
    if (!stack) return;

    const libraryBundle = libraryBundleForStack(stack);
    const libraryData = { ...library };
    delete libraryData.id;
    const existingStacks = libraryStacks(library);
    const existingStackKeys = new Set(
      existingStacks.map(
        (libraryStack) =>
          `${libraryStack.name}:${(libraryStack.customBlockIds ?? collectCustomBlockIdsFromTree(libraryStack.blocks ?? [])).join(",")}`
      )
    );
    const addedStacks = libraryBundle.stacks.filter((libraryStack) => {
      const key = `${libraryStack.name}:${(libraryStack.customBlockIds ?? []).join(",")}`;
      return !existingStackKeys.has(key);
    });
    const nextStacks = [...existingStacks, ...addedStacks];
    const nextCustomBlocks = mergeCustomBlockDefinitions(
      libraryCustomBlocks(library),
      libraryBundle.customBlocks
    );

    try {
      await saveCodeLibrary(
        user?.uid || "guest", library.id,
        {
          ...libraryData,
          stacks: nextStacks,
          stack: libraryData.stack ?? nextStacks[0],
          customBlocks: nextCustomBlocks,
        },
        { merge: true }
      );
      setLibraryError("");
      setExportingStackId("");
      setNewLibraryName("");
    } catch (error) {
      console.warn("Could not update library:", error);
      setLibraryError(
        "Could not update your local code library."
      );
    }
  }

  function addLibraryDependency(library) {
    const importedStacks = libraryStacks(library).map((libraryStack, index) => ({
      id: `stack-library-${library.id}-${stacks.length + index + 1}`,
      name: libraryStack.name ?? library.name ?? "Library",
      blocks: (libraryStack.blocks ?? []).map(cloneBlockInstance),
      sourceLibraryId: library.id,
    }));
    if (!importedStacks.length) return;

    const nextDependencies = Array.from(
      new Set([...(project.dependencies ?? []), library.id])
    );

    setWorkspace([...stacks, ...importedStacks], arrangeBlocks, {
      activeStackId: importedStacks[0].id,
      dependencies: nextDependencies,
      customBlocks: mergeCustomBlockDefinitions(
        project.customBlocks ?? [],
        libraryCustomBlocks(library)
      ),
    });
    setDependencyPickerOpen(false);
    setPlusMenuOpen(false);
  }

  function deleteStack(stackId) {
    const stack = stacks.find((item) => item.id === stackId);
    if (!stack) return;
    if (!window.confirm(`Delete script "${stack.name}"?`)) return;

    const nextStacks =
      stacks.length > 1
        ? stacks.filter((item) => item.id !== stackId)
        : [{ ...stack, blocks: [], name: stack.name || "Main" }];
    const nextActiveStackId =
      activeStackId === stackId ? nextStacks[0]?.id ?? "stack-main" : activeStackId;

    setStacks(nextStacks, { activeStackId: nextActiveStackId });
  }

  function insertStackIntoProject(targetTitle) {
    const sourceStack = stacks.find((stack) => stack.id === insertingStackId);
    const targetProject = allProjects[targetTitle];
    if (!sourceStack || !targetProject) return;

    const targetStacks = getProjectStacks(targetProject);
    const insertedStack = {
      ...sourceStack,
      id: `${sourceStack.id}-inserted-${targetStacks.length + 1}`,
      name: `${sourceStack.name} copy`,
      blocks: (sourceStack.blocks ?? []).map(cloneBlockInstance),
    };
    const nextStacks = [...targetStacks, insertedStack];

    setAllProjects({
      ...allProjects,
      [targetTitle]: {
        ...targetProject,
        stacks: nextStacks,
        blocks: nextStacks[0]?.blocks ?? [],
      },
    });
    setInsertingStackId("");
  }

  function renameStack(stackId, name) {
    setStacks(
      stacks.map((stack) =>
        stack.id === stackId ? { ...stack, name } : stack
      )
    );
  }

  function createVariable() {
    const variableName = window.prompt("Variable name");
    if (!variableName?.trim()) return;

    const safeName = variableName.trim().replace(/\s+/g, "_");
    const variables = Array.from(new Set([...(project.variables ?? []), safeName]));
    setProject({ ...project, variables });
  }

  function openCustomBlockMaker() {
    setCustomBlockDraft({
      name: "my block",
      items: [],
    });
  }

  function updateCustomBlockDraftItem(index, patch) {
    setCustomBlockDraft((current) => ({
      ...current,
      items: (current?.items ?? []).map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item
      ),
    }));
  }

  function addCustomBlockDraftItem(item) {
    setCustomBlockDraft((current) => ({
      ...current,
      items: [...(current?.items ?? []), item],
    }));
  }

  function removeCustomBlockDraftItem(index) {
    setCustomBlockDraft((current) => ({
      ...current,
      items: (current?.items ?? []).filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function finishCustomBlock() {
    const name = customBlockDraft?.name?.trim();
    if (!name) return;

    const customBlockId = `custom-${slugifyIdentifier(name, "block")}-${
      (project.customBlocks ?? []).length + 1
    }`;
    const customBlock = {
      id: customBlockId,
      name,
      items: (customBlockDraft.items ?? [])
        .map((item, index) =>
          item.kind === "label"
            ? { ...item, label: item.label?.trim() || `label ${index + 1}` }
            : { ...item, name: item.name?.trim() || `input${index + 1}` }
        )
        .filter((item) =>
          item.kind === "label" ? Boolean(item.label) : Boolean(item.name)
        ),
    };
    const definitionBlock = makeBlockInstance(makeCustomDefinitionBlock(customBlock));
    const definitionStack = {
      id: `stack-custom-${customBlock.id}`,
      name: `define ${customBlock.name}`,
      blocks: [definitionBlock],
    };

    setProject({
      ...project,
      customBlocks: [...(project.customBlocks ?? []), customBlock],
      stacks: [...stacks, definitionStack],
      blocks: stacks[0]?.blocks ?? project.blocks ?? [],
      activeStackId: definitionStack.id,
    });
    setCustomBlockDraft(null);
    setSelectedCategory("Logic");
  }

  function addBlock(blockId, stackId = activeStackId) {
    const block = blockLibrary.find((item) => item.id === blockId);
    if (!block) return;
    if (!canLiveOnCanvas(block)) return;

    const instance = makeBlockInstance(block);
    setStacks(addBlockToStack(stacks, stackId, instance), { activeStackId: stackId });
    setSelectedBlockId(instance.instanceId);
    setPendingPaletteBlockId("");
  }

  function addBlockToArrange(blockId) {
    const block = blockLibrary.find((item) => item.id === blockId);
    if (!block) return;
    if (!canLiveInArrange(block)) return;

    const instance = makeBlockInstance(block);
    setArrangeBlocks([...arrangeBlocks, instance]);
    setSelectedBlockId(instance.instanceId);
    setPendingPaletteBlockId("");
  }

  function removeBlock(instanceId) {
    const workspace = removeBlockFromWorkspace(stacks, arrangeBlocks, instanceId);
    setWorkspace(workspace.stacks, workspace.arrangeBlocks);
    setSelectedBlockId((current) => (current === instanceId ? "" : current));
  }

  useEffect(() => {
    function handleKeyDown(event) {
      const tagName = event.target?.tagName;
      if (tagName === "INPUT" || tagName === "SELECT" || tagName === "TEXTAREA") {
        return;
      }

      if ((event.key === "Delete" || event.key === "Backspace") && selectedBlockId) {
        event.preventDefault();
        removeBlock(selectedBlockId);
      }
    }

    if (!interactive) return;
    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  function updateField(instanceId, key, value) {
    const updater = (block) => ({
        ...block,
        fields: {
          ...(block.fields ?? {}),
          [key]: value,
        },
      });

    setWorkspace(
      updateStacksBlockTree(stacks, instanceId, updater),
      updateBlockTree(arrangeBlocks, instanceId, updater)
    );
  }

  function getDraggedBlock(event) {
    const paletteId = event.dataTransfer.getData("palette-block-id");
    if (paletteId) {
      const block = blockLibrary.find((item) => item.id === paletteId);
      return block ? makeBlockInstance(block) : null;
    }

    const editorId = event.dataTransfer.getData("editor-block-id");
    return editorId
      ? findBlockInStacks(stacks, editorId) ?? findBlockInTree(arrangeBlocks, editorId)
      : null;
  }

  function dropInSocket(parentId, socketKey, socketType, event) {
    const dragged = getDraggedBlock(event);
    if (!canLiveInSocket(dragged, socketType)) return;

    const editorId = event.dataTransfer.getData("editor-block-id");
    const workspace = editorId
      ? removeBlockFromWorkspace(stacks, arrangeBlocks, editorId)
      : { stacks, arrangeBlocks };

    const updater = (block) => ({
        ...block,
        condition: socketKey === "condition" ? dragged : block.condition,
        socketBlocks: {
          ...(block.socketBlocks ?? {}),
          [socketKey]: dragged,
        },
      });

    setWorkspace(
      updateStacksBlockTree(workspace.stacks, parentId, updater),
      updateBlockTree(workspace.arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(dragged.instanceId);
  }

  function placePendingInSocket(parentId, socketKey, socketType) {
    const block = blockLibrary.find((item) => item.id === pendingPaletteBlockId);
    if (!canLiveInSocket(block, socketType)) return;

    const instance = makeBlockInstance(block);
    const updater = (parent) => ({
        ...parent,
        condition: socketKey === "condition" ? instance : parent.condition,
        socketBlocks: {
          ...(parent.socketBlocks ?? {}),
          [socketKey]: instance,
        },
      });

    setWorkspace(
      updateStacksBlockTree(stacks, parentId, updater),
      updateBlockTree(arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
    setPendingPaletteBlockId("");
  }

  function dropInValue(parentId, fieldKey, socketType, event) {
    const dragged = getDraggedBlock(event);
    if (!canLiveInSocket(dragged, socketType)) return;

    const editorId = event.dataTransfer.getData("editor-block-id");
    const workspace = editorId
      ? removeBlockFromWorkspace(stacks, arrangeBlocks, editorId)
      : { stacks, arrangeBlocks };

    const updater = (block) => ({
        ...block,
        valueBlocks: {
          ...(block.valueBlocks ?? {}),
          [fieldKey]: dragged,
        },
      });

    setWorkspace(
      updateStacksBlockTree(workspace.stacks, parentId, updater),
      updateBlockTree(workspace.arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(dragged.instanceId);
  }

  function placePendingInValue(parentId, fieldKey, socketType) {
    const block = blockLibrary.find((item) => item.id === pendingPaletteBlockId);
    if (!canLiveInSocket(block, socketType)) return;

    const instance = makeBlockInstance(block);
    const updater = (parent) => ({
        ...parent,
        valueBlocks: {
          ...(parent.valueBlocks ?? {}),
          [fieldKey]: instance,
        },
      });

    setWorkspace(
      updateStacksBlockTree(stacks, parentId, updater),
      updateBlockTree(arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
    setPendingPaletteBlockId("");
  }

  function dropInChildren(parentId, event) {
    const paletteId = event.dataTransfer.getData("palette-block-id");
    const editorId = event.dataTransfer.getData("editor-block-id");
    const block = paletteId
      ? blockLibrary.find((item) => item.id === paletteId)
      : findBlockInStacks(stacks, editorId) ?? findBlockInTree(arrangeBlocks, editorId);
    if (!canLiveInStack(block)) return;
    if (editorId && findBlockInTree(block?.children ?? [], parentId)) return;

    const instance = paletteId ? makeBlockInstance(block) : block;
    const workspace = editorId
      ? removeBlockFromWorkspace(stacks, arrangeBlocks, editorId)
      : { stacks, arrangeBlocks };

    const updater = (parent) => ({
        ...parent,
        children: [...(parent.children ?? []), instance],
      });

    setWorkspace(
      updateStacksBlockTree(workspace.stacks, parentId, updater),
      updateBlockTree(workspace.arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
  }

  function dropInElseChildren(parentId, event) {
    const paletteId = event.dataTransfer.getData("palette-block-id");
    const editorId = event.dataTransfer.getData("editor-block-id");
    const block = paletteId
      ? blockLibrary.find((item) => item.id === paletteId)
      : findBlockInStacks(stacks, editorId) ?? findBlockInTree(arrangeBlocks, editorId);
    if (!canLiveInStack(block)) return;
    if (editorId && findBlockInTree(block?.children ?? [], parentId)) return;
    if (editorId && findBlockInTree(block?.elseChildren ?? [], parentId)) return;

    const instance = paletteId ? makeBlockInstance(block) : block;
    const workspace = editorId
      ? removeBlockFromWorkspace(stacks, arrangeBlocks, editorId)
      : { stacks, arrangeBlocks };

    const updater = (parent) => ({
        ...parent,
        elseChildren: [...(parent.elseChildren ?? []), instance],
      });

    setWorkspace(
      updateStacksBlockTree(workspace.stacks, parentId, updater),
      updateBlockTree(workspace.arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
  }

  function placePendingInChildren(parentId) {
    const block = blockLibrary.find((item) => item.id === pendingPaletteBlockId);
    if (!canLiveInStack(block)) return;

    const instance = makeBlockInstance(block);
    const updater = (parent) => ({
        ...parent,
        children: [...(parent.children ?? []), instance],
      });

    setWorkspace(
      updateStacksBlockTree(stacks, parentId, updater),
      updateBlockTree(arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
    setPendingPaletteBlockId("");
  }

  function placePendingInElseChildren(parentId) {
    const block = blockLibrary.find((item) => item.id === pendingPaletteBlockId);
    if (!canLiveInStack(block)) return;

    const instance = makeBlockInstance(block);
    const updater = (parent) => ({
        ...parent,
        elseChildren: [...(parent.elseChildren ?? []), instance],
      });

    setWorkspace(
      updateStacksBlockTree(stacks, parentId, updater),
      updateBlockTree(arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
    setPendingPaletteBlockId("");
  }

  function addElseIfBranch(instanceId) {
    const updater = (block) => ({
      ...block,
      elseIfBranches: [
        ...(block.elseIfBranches ?? []),
        { condition: null, children: [] },
      ],
    });

    setWorkspace(
      updateStacksBlockTree(stacks, instanceId, updater),
      updateBlockTree(arrangeBlocks, instanceId, updater)
    );
  }

  function removeElseIfBranches(instanceId) {
    const updater = (block) => ({
      ...block,
      elseIfBranches: (block.elseIfBranches ?? []).slice(0, -1),
    });

    setWorkspace(
      updateStacksBlockTree(stacks, instanceId, updater),
      updateBlockTree(arrangeBlocks, instanceId, updater)
    );
  }

  function dropInElseIfSocket(parentId, branchIndex, event) {
    const dragged = getDraggedBlock(event);
    if (!canLiveInSocket(dragged, "boolean")) return;

    const editorId = event.dataTransfer.getData("editor-block-id");
    const workspace = editorId
      ? removeBlockFromWorkspace(stacks, arrangeBlocks, editorId)
      : { stacks, arrangeBlocks };

    const updater = (block) => ({
      ...block,
      elseIfBranches: (block.elseIfBranches ?? []).map((branch, index) =>
        index === branchIndex ? { ...branch, condition: dragged } : branch
      ),
    });

    setWorkspace(
      updateStacksBlockTree(workspace.stacks, parentId, updater),
      updateBlockTree(workspace.arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(dragged.instanceId);
  }

  function placePendingInElseIfSocket(parentId, branchIndex) {
    const block = blockLibrary.find((item) => item.id === pendingPaletteBlockId);
    if (!canLiveInSocket(block, "boolean")) return;

    const instance = makeBlockInstance(block);
    const updater = (parent) => ({
      ...parent,
      elseIfBranches: (parent.elseIfBranches ?? []).map((branch, index) =>
        index === branchIndex ? { ...branch, condition: instance } : branch
      ),
    });

    setWorkspace(
      updateStacksBlockTree(stacks, parentId, updater),
      updateBlockTree(arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
    setPendingPaletteBlockId("");
  }

  function dropInElseIfChildren(parentId, branchIndex, event) {
    const paletteId = event.dataTransfer.getData("palette-block-id");
    const editorId = event.dataTransfer.getData("editor-block-id");
    const block = paletteId
      ? blockLibrary.find((item) => item.id === paletteId)
      : findBlockInStacks(stacks, editorId) ?? findBlockInTree(arrangeBlocks, editorId);
    if (!canLiveInStack(block)) return;

    const instance = paletteId ? makeBlockInstance(block) : block;
    const workspace = editorId
      ? removeBlockFromWorkspace(stacks, arrangeBlocks, editorId)
      : { stacks, arrangeBlocks };

    const updater = (parent) => ({
      ...parent,
      elseIfBranches: (parent.elseIfBranches ?? []).map((branch, index) =>
        index === branchIndex
          ? { ...branch, children: [...(branch.children ?? []), instance] }
          : branch
      ),
    });

    setWorkspace(
      updateStacksBlockTree(workspace.stacks, parentId, updater),
      updateBlockTree(workspace.arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
  }

  function placePendingInElseIfChildren(parentId, branchIndex) {
    const block = blockLibrary.find((item) => item.id === pendingPaletteBlockId);
    if (!canLiveInStack(block)) return;

    const instance = makeBlockInstance(block);
    const updater = (parent) => ({
      ...parent,
      elseIfBranches: (parent.elseIfBranches ?? []).map((branch, index) =>
        index === branchIndex
          ? { ...branch, children: [...(branch.children ?? []), instance] }
          : branch
      ),
    });

    setWorkspace(
      updateStacksBlockTree(stacks, parentId, updater),
      updateBlockTree(arrangeBlocks, parentId, updater)
    );
    setSelectedBlockId(instance.instanceId);
    setPendingPaletteBlockId("");
  }

  function dropAfterBlock(targetId, event) {
    const paletteId = event.dataTransfer.getData("palette-block-id");
    const editorId = event.dataTransfer.getData("editor-block-id");
    if (editorId === targetId) return;

    const block = paletteId
      ? blockLibrary.find((item) => item.id === paletteId)
      : findBlockInStacks(stacks, editorId) ?? findBlockInTree(arrangeBlocks, editorId);
    if (!canLiveInStack(block) && !canLiveOnCanvas(block)) return;
    if (editorId && findBlockInTree(block?.children ?? [], targetId)) return;
    const targetBlock =
      findBlockInStacks(stacks, targetId) ?? findBlockInTree(arrangeBlocks, targetId);
    if (!targetBlock) return;

    const instance = paletteId ? makeBlockInstance(block) : block;
    const workspace = editorId
      ? removeBlockFromWorkspace(stacks, arrangeBlocks, editorId)
      : { stacks, arrangeBlocks };

    const stackResult = insertBlockAfterTargetInStacks(
      workspace.stacks,
      targetBlock.instanceId,
      instance
    );
    const arrangeResult = insertBlockAfterTarget(
      workspace.arrangeBlocks,
      targetBlock.instanceId,
      instance
    );
    if (!stackResult.inserted && !arrangeResult.inserted) return;

    setWorkspace(stackResult.stacks, arrangeResult.blocks);
    setSelectedBlockId(instance.instanceId);
  }

  const generatedPython = buildProjectPython(syncedStacks);

  function placePendingOnCanvas() {
    if (!pendingPaletteBlockId) return false;

    addBlockToArrange(pendingPaletteBlockId);
    return true;
  }

  function dropOnStack(event, stackId) {
    event.preventDefault();
    event.stopPropagation();

    const blockId = event.dataTransfer.getData("palette-block-id");
    if (blockId) {
      addBlock(blockId, stackId);
      return;
    }

    const editorId = event.dataTransfer.getData("editor-block-id");
    const editorBlock =
      findBlockInStacks(stacks, editorId) ?? findBlockInTree(arrangeBlocks, editorId);
    if (editorBlock && canLiveOnCanvas(editorBlock)) {
      const workspace = removeBlockFromWorkspace(stacks, arrangeBlocks, editorId);
      setWorkspace(
        addBlockToStack(workspace.stacks, stackId, editorBlock),
        workspace.arrangeBlocks,
        { activeStackId: stackId }
      );
      setSelectedBlockId(editorId);
    }
  }

  function dropOnArrange(event) {
    event.preventDefault();
    event.stopPropagation();

    const blockId = event.dataTransfer.getData("palette-block-id");
    if (blockId) {
      addBlockToArrange(blockId);
      return;
    }

    const editorId = event.dataTransfer.getData("editor-block-id");
    const editorBlock =
      findBlockInStacks(stacks, editorId) ?? findBlockInTree(arrangeBlocks, editorId);
    if (editorBlock && canLiveInArrange(editorBlock)) {
      const workspace = removeBlockFromWorkspace(stacks, arrangeBlocks, editorId);
      setWorkspace(workspace.stacks, [...workspace.arrangeBlocks, editorBlock]);
      setSelectedBlockId(editorId);
    }
  }

  return (
    <main className="ide">
      <div
        className={`vexEditorBody ${rightPanelOpen ? "" : "sidePanelClosed"} ${
          arrangeOpen ? "" : "arrangeClosed"
        }`}
      >
        <aside className="build-code-toolbox" aria-label="Block toolbox">
          <header><span className="eyebrow">BLOCKS</span><input aria-label="Search blocks" placeholder="Search blocks..." value={blockSearch} onChange={e=>setBlockSearch(e.target.value)}/>
          <select aria-label="Block category" value={selectedCategory} onChange={e=>{setSelectedCategory(e.target.value);setBlockSearch("")}}>{BLOCK_CATEGORIES.map(category=><option key={category.name}>{category.name}</option>)}</select>
          <div className="build-code-definitions"><button onClick={createVariable}>+ Variable</button><button onClick={openCustomBlockMaker}>+ Function</button></div></header>
        <BlockPalette
          search={blockSearch}
          selectedCategory={selectedCategory}
          blockLibrary={blockLibrary}
          devices={devices}
          onDropEditorBlock={removeBlock}
          pendingPaletteBlockId={pendingPaletteBlockId}
          onCreateVariable={createVariable}
          onPickBlock={(blockId) => {
            setPendingPaletteBlockId((current) =>
              current === blockId ? "" : blockId
            );
            setSelectedBlockId("");
          }}
          onCreateCustomBlock={openCustomBlockMaker}
        /><p className="build-code-hint">Drag a block into your script, or select a block and tap its destination.</p></aside>

        <section
          className="workspaceShell"
          onClick={() => {
            if (placePendingOnCanvas()) return;

            setSelectedBlockId("");
            setOpenStackMenuId("");
            setArrangeMenuOpen(false);
            setPlusMenuOpen(false);
          }}
        >
          <div className="build-script-toolbar" onClick={e=>e.stopPropagation()}>
            <strong>SCRIPTS</strong><button onClick={createStack}>+ Script</button>
            <button onClick={()=>setDependencyPickerOpen(true)}>Libraries</button>
            <button aria-pressed={arrangeOpen} onClick={()=>setArrangeOpen(value=>!value)}>Scratch space</button>
          </div>

          <div className="blockCanvas stackArrangeCanvas">
            <div className="stackLaneScroller">
              <div className="stackLaneTop">
                <div className="stackHeaderTrack">
                  {syncedStacks.map((stack) => (
                    <div
                      className={`stackHeaderCell ${
                        activeStackId === stack.id ? "active" : ""
                      }`}
                      key={stack.id}
                      style={{ "--stack-width": `${estimateStackWidth(stack)}px` }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setProject({ ...project, activeStackId: stack.id });
                      }}
                    >
                      <input
                        className="stackNameInput"
                        value={stack.name}
                        onChange={(e) => renameStack(stack.id, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <button
                        className="stackMenuButton"
                        title="Script options"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenStackMenuId((current) =>
                            current === stack.id ? "" : stack.id
                          );
                        }}
                      >
                        ...
                      </button>
                      {openStackMenuId === stack.id && (
                        <div
                          className="stackMenuPopup"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => {
                              setOpenStackMenuId("");
                              deleteStack(stack.id);
                            }}
                          >
                            Delete script
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openExportLibraryPage(stack.id);
                            }}
                          >
                            Export as library
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenStackMenuId("");
                              setInsertingStackId(stack.id);
                            }}
                          >
                            Insert into...
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="stackLaneBottom">
                <div className="stackColumnTrack">
                  {syncedStacks.filter(stack=>stack.id===activeStackId).map((stack, index) => (
                    <div
                      className={`stackColumn ${index === 0 ? "firstStackColumn" : ""} ${
                        activeStackId === stack.id ? "active" : ""
                      }`}
                      key={stack.id}
                      style={{ "--stack-width": `${estimateStackWidth(stack)}px` }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (placePendingOnCanvas(stack.id)) return;
                        setProject({ ...project, activeStackId: stack.id });
                        setSelectedBlockId("");
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => dropOnStack(e, stack.id)}
                    >
                      {(stack.blocks ?? []).map((block) => (
                        <div className="stackItem rootStackItem" key={block.instanceId}>
                          <VexBlockShape
                            block={block}
                            devices={devices}
                            className="editorBlock"
                            draggable
                            selectedBlockId={selectedBlockId}
                            onSelect={setSelectedBlockId}
                            onFieldChange={updateField}
                            onSocketDrop={dropInSocket}
                            onValueDrop={dropInValue}
                            onPendingSocket={placePendingInSocket}
                            onPendingValue={placePendingInValue}
                            onPendingChildren={placePendingInChildren}
                            onPendingElseChildren={placePendingInElseChildren}
                            onElseIfSocketDrop={dropInElseIfSocket}
                            onPendingElseIfSocket={placePendingInElseIfSocket}
                            onDropInElseIfChildren={dropInElseIfChildren}
                            onPendingElseIfChildren={placePendingInElseIfChildren}
                            onAddElseIf={addElseIfBranch}
                            onRemoveElseIf={removeElseIfBranches}
                            onDropOnBlock={dropAfterBlock}
                            onDropInChildren={dropInChildren}
                            onDropInElseChildren={dropInElseChildren}
                            onDragStart={(e) => {
                              e.dataTransfer.setData("editor-block-id", block.instanceId);
                              e.dataTransfer.setData("drag-shape", block.shape ?? "stack");
                              e.dataTransfer.effectAllowed = "move";
                              e.stopPropagation();
                            }}
                          />
                          <StackDropZone
                            targetId={block.instanceId}
                            onDropOnBlock={dropAfterBlock}
                          />
                        </div>
                      ))}

                      {(stack.blocks ?? []).length === 0 && (
                        <div className="emptyStackColumn">Drop blocks here to build this script</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {dependencyPickerOpen && (
              <div
                className="dependencyPicker"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="dependencyPickerHeader">
                  <strong>Add a library</strong>
                  <button onClick={() => setDependencyPickerOpen(false)}>Close</button>
                </div>

                <div className="dependencyList">
                  {libraryError && (
                    <p className="libraryErrorText">{libraryError}</p>
                  )}

                  {libraries.map((library) => (
                    <button
                      key={library.id}
                      className="dependencyItem"
                      onClick={() => addLibraryDependency(library)}
                    >
                      <span>{library.name}</span>
                      <small>{library.ownerEmail || "Public library"}</small>
                    </button>
                  ))}

                  {libraries.length === 0 && (
                    <p className="emptyDependencyText">
                      No libraries have been exported yet.
                    </p>
                  )}
                </div>
              </div>
            )}

            {customBlockDraft && (
              <div
                className="customBlockMaker"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="customBlockMakerHeader">
                  <strong>Make a Block</strong>
                  <button onClick={() => setCustomBlockDraft(null)}>Close</button>
                </div>

                <label className="customBlockField">
                  <span>Name</span>
                  <input
                    value={customBlockDraft.name}
                    onChange={(e) =>
                      setCustomBlockDraft({
                        ...customBlockDraft,
                        name: e.target.value,
                      })
                    }
                  />
                </label>

                <div className="customBlockPreview">
                  <VexBlockShape
                    block={makeCustomCallBlock({
                      id: "draft",
                      name: customBlockDraft.name || "my block",
                      items: customBlockDraft.items,
                    })}
                    devices={devices}
                    className="paletteBlock"
                  />
                </div>

                <div className="customBlockItems">
                  {(customBlockDraft.items ?? []).map((item, index) => (
                    <div className="customBlockItemRow" key={index}>
                      <select
                        value={item.kind === "label" ? "label" : item.type}
                        onChange={(e) => {
                          const value = e.target.value;
                          updateCustomBlockDraftItem(
                            index,
                            value === "label"
                              ? { kind: "label", label: item.label ?? item.name ?? "label" }
                              : { kind: "argument", type: value, name: item.name ?? item.label ?? "input" }
                          );
                        }}
                      >
                        <option value="label">Label</option>
                        <option value="number">Number</option>
                        <option value="text">Text</option>
                        <option value="boolean">Boolean</option>
                      </select>
                      <input
                        value={item.kind === "label" ? item.label ?? "" : item.name ?? ""}
                        onChange={(e) =>
                          updateCustomBlockDraftItem(
                            index,
                            item.kind === "label"
                              ? { label: e.target.value }
                              : { name: e.target.value }
                          )
                        }
                        placeholder={item.kind === "label" ? "label text" : "argument name"}
                      />
                      <button onClick={() => removeCustomBlockDraftItem(index)}>
                        Delete
                      </button>
                    </div>
                  ))}
                </div>

                <div className="customBlockAddButtons">
                  <button onClick={() => addCustomBlockDraftItem({ kind: "label", label: "label" })}>
                    Label
                  </button>
                  <button onClick={() => addCustomBlockDraftItem({ kind: "argument", type: "number", name: "number" })}>
                    Number
                  </button>
                  <button onClick={() => addCustomBlockDraftItem({ kind: "argument", type: "text", name: "text" })}>
                    Text
                  </button>
                  <button onClick={() => addCustomBlockDraftItem({ kind: "argument", type: "boolean", name: "condition" })}>
                    Boolean
                  </button>
                </div>

                <div className="customBlockMakerActions">
                  <button onClick={() => setCustomBlockDraft(null)}>Cancel</button>
                  <button onClick={finishCustomBlock}>Done</button>
                </div>
              </div>
            )}

            {exportingStackId && (
              <div
                className="libraryExportPage"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="libraryExportHeader">
                  <div>
                    <strong>Export as Library</strong>
                    <span>
                      {stacks.find((stack) => stack.id === exportingStackId)?.name}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setExportingStackId("");
                      setNewLibraryName("");
                    }}
                  >
                    Close
                  </button>
                </div>

                <section className="libraryExportSection">
                  <h3>Make a new library</h3>
                  {libraryError && (
                    <p className="libraryErrorText">{libraryError}</p>
                  )}
                  <div className="libraryExportCreate">
                    <input
                      value={newLibraryName}
                      onChange={(e) => setNewLibraryName(e.target.value)}
                      placeholder="Library name"
                    />
                    <button onClick={exportStackToNewLibrary}>Create</button>
                  </div>
                </section>

                <section className="libraryExportSection">
                  <h3>Add to one of your libraries</h3>
                  <div className="dependencyList">
                    {libraries
                      .filter((library) => library.ownerUid === user?.uid)
                      .map((library) => (
                          <button
                            key={library.id}
                            className="dependencyItem"
                            onClick={(e) => {
                              e.stopPropagation();
                              exportStackToExistingLibrary(library);
                            }}
                          >
                          <span>{library.name}</span>
                          <small>{libraryStacks(library).length} stack(s)</small>
                        </button>
                      ))}

                    {libraries.filter((library) => library.ownerUid === user?.uid).length === 0 && (
                      <p className="emptyDependencyText">
                        You have not exported any libraries yet.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            )}

            {insertingStackId && (
              <div
                className="libraryExportPage"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="libraryExportHeader">
                  <div>
                    <strong>Insert Stack Into Project</strong>
                    <span>
                      {stacks.find((stack) => stack.id === insertingStackId)?.name}
                    </span>
                  </div>
                  <button onClick={() => setInsertingStackId("")}>
                    Close
                  </button>
                </div>

                <section className="libraryExportSection">
                  <h3>Choose a project</h3>
                  <div className="dependencyList">
                    {Object.entries(allProjects)
                      .filter(([title, targetProject]) => {
                        if (title === openProjectTitle) return false;
                        return targetProject.owner === user.uid || targetProject.hiddenFromCode;
                      })
                      .map(([title, targetProject]) => (
                        <button
                          key={title}
                          className="dependencyItem"
                          onClick={() => insertStackIntoProject(title)}
                        >
                          <span>{targetProject.title ?? title.replace(/^shared:|^assignment:/, "")}</span>
                          <small>
                            {targetProject.hiddenFromCode ? "Shared or assigned" : "Code project"}
                          </small>
                        </button>
                      ))}

                    {Object.entries(allProjects).filter(([title, targetProject]) => {
                      if (title === openProjectTitle) return false;
                      return targetProject.owner === user.uid || targetProject.hiddenFromCode;
                    }).length === 0 && (
                      <p className="emptyDependencyText">
                        No other accessible projects yet.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            )}

            <div
              className="freeArrangeSpace"
              onClick={(e) => {
                e.stopPropagation();
                if (placePendingOnCanvas()) return;
                setSelectedBlockId("");
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={dropOnArrange}
            >
              <div className="arrangeBlockStage">
                {syncedArrangeBlocks.map((block) => (
                  <div className="stackItem arrangeStackItem" key={block.instanceId}>
                    <VexBlockShape
                      block={block}
                      devices={devices}
                      className="editorBlock"
                      draggable
                      selectedBlockId={selectedBlockId}
                      onSelect={setSelectedBlockId}
                      onFieldChange={updateField}
                      onSocketDrop={dropInSocket}
                      onValueDrop={dropInValue}
                      onPendingSocket={placePendingInSocket}
                      onPendingValue={placePendingInValue}
                      onPendingChildren={placePendingInChildren}
                      onPendingElseChildren={placePendingInElseChildren}
                      onElseIfSocketDrop={dropInElseIfSocket}
                      onPendingElseIfSocket={placePendingInElseIfSocket}
                      onDropInElseIfChildren={dropInElseIfChildren}
                      onPendingElseIfChildren={placePendingInElseIfChildren}
                      onAddElseIf={addElseIfBranch}
                      onRemoveElseIf={removeElseIfBranches}
                      onDropOnBlock={dropAfterBlock}
                      onDropInChildren={dropInChildren}
                      onDropInElseChildren={dropInElseChildren}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("editor-block-id", block.instanceId);
                        e.dataTransfer.setData("drag-shape", block.shape ?? "stack");
                        e.dataTransfer.effectAllowed = "move";
                        e.stopPropagation();
                      }}
                    />
                    <StackDropZone
                      targetId={block.instanceId}
                      onDropOnBlock={dropAfterBlock}
                    />
                  </div>
                ))}

                {syncedArrangeBlocks.length === 0 && (
                  <span>Drag blocks here, arrange them, then drop them into a stack.</span>
                )}
              </div>
            </div>
          </div>
        </section>

        {rightPanelOpen && (
          <RightPanel
            rightPanel={rightPanel}
            generatedPython={generatedPython}
            project={project}
            setProject={setProject}
          />
        )}
      </div>
    </main>
  );
}
