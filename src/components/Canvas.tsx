import {
  Background,
  ConnectionMode,
  ControlButton,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  useNodesInitialized,
  useReactFlow,
  type Connection,
  type OnConnectEnd,
} from '@xyflow/react';
import { useCallback, useEffect, useRef, type DragEvent } from 'react';
import { DRAG_TYPE, nodeFromLibrary } from '../lib/dnd';
import { facingSide, GRID, snap } from '../model/diagram';
import type { FlowEdge, FlowNode } from '../model/flow';
import { useEditor } from '../store/editor';
import { usePrefs } from '../store/prefs';
import { MagnetIcon } from './icons';
import { ServiceNode } from './ServiceNode';
import { ShapeNode } from './ShapeNode';

const nodeTypes = { service: ServiceNode, shape: ShapeNode };
const snapGrid: [number, number] = [GRID, GRID];
export const fitOptions = { padding: '48px', maxZoom: 1 } as const;

const minimapFill = (n: FlowNode) => (n.type === 'shape' ? 'transparent' : 'var(--line-strong)');
const minimapStroke = (n: FlowNode) =>
  n.type === 'shape' ? `var(--shape-${n.data.shape.color})` : 'transparent';

export function Canvas({ readOnly }: { readOnly: boolean }) {
  const nodes = useEditor((s) => s.flowNodes);
  const edges = useEditor((s) => s.flowEdges);
  const onNodesChange = useEditor((s) => s.onNodesChange);
  const onEdgesChange = useEditor((s) => s.onEdgesChange);
  const addNode = useEditor((s) => s.addNode);
  const connect = useEditor((s) => s.connect);
  const snapOn = usePrefs((s) => s.snap);
  const toggleSnap = usePrefs((s) => s.toggleSnap);
  const { screenToFlowPosition, getInternalNode } = useReactFlow<FlowNode, FlowEdge>();

  useFitOnLoad();
  useKeepSelectionVisible();

  const onConnect = useCallback(
    (c: Connection) =>
      connect({
        source: c.source,
        target: c.target,
        sourceHandle: c.sourceHandle ?? undefined,
        targetHandle: c.targetHandle ?? undefined,
      }),
    [connect],
  );

  /** Dropping a connection anywhere on a node connects to the side that faces the source. */
  const onConnectEnd = useCallback<OnConnectEnd>(
    (event, state) => {
      if (state.isValid || !state.fromNode || !state.fromHandle || 'touches' in event) return;
      const element = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>('.react-flow__node');
      const target = element?.dataset.id && getInternalNode(element.dataset.id);
      if (!target) return;
      const from = state.fromNode;
      connect({
        source: from.id,
        sourceHandle: state.fromHandle.id ?? undefined,
        target: target.id,
        targetHandle: facingSide(
          {
            x: from.internals.positionAbsolute.x + (from.measured.width ?? 0) / 2,
            y: from.internals.positionAbsolute.y + (from.measured.height ?? 0) / 2,
          },
          {
            ...target.internals.positionAbsolute,
            width: target.measured.width ?? 1,
            height: target.measured.height ?? 1,
          },
        ),
      });
    },
    [connect, getInternalNode],
  );

  const onDrop = (event: DragEvent) => {
    const item = event.dataTransfer.getData(DRAG_TYPE);
    if (!item || readOnly) return;
    event.preventDefault();
    const center = screenToFlowPosition(
      { x: event.clientX, y: event.clientY },
      { snapToGrid: false },
    );
    const node = nodeFromLibrary(item, center);
    if (node) addNode(snapOn ? { ...node, position: snap(node.position) } : node);
  };

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onConnectEnd={onConnectEnd}
      onDrop={onDrop}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      connectionMode={ConnectionMode.Loose}
      // Dragging moves a node without opening its details. A click opens them.
      selectNodesOnDrag={false}
      // A selected box must stay behind the services that sit on it.
      elevateNodesOnSelect={false}
      nodesDraggable={!readOnly}
      nodesConnectable={!readOnly}
      edgesReconnectable={false}
      snapToGrid={snapOn}
      snapGrid={snapGrid}
      minZoom={0.1}
      maxZoom={2.5}
      // Shortcuts live in one place: see useShortcuts.
      deleteKeyCode={null}
      zoomOnDoubleClick={false}
      fitViewOptions={fitOptions}
      aria-label="Diagram canvas"
    >
      <Background gap={GRID} size={1.25} />
      <MiniMap
        nodeColor={minimapFill}
        nodeStrokeColor={minimapStroke}
        width={150}
        height={104}
        pannable
        zoomable
        ariaLabel="Minimap"
        className="max-lg:hidden!"
      />
      <Controls showInteractive={false} fitViewOptions={fitOptions} position="bottom-left">
        {!readOnly && (
          <ControlButton
            onClick={toggleSnap}
            aria-pressed={snapOn}
            aria-label="Snap to grid"
            title={snapOn ? 'Snap to grid: on' : 'Snap to grid: off'}
            className={snapOn ? 'text-accent!' : 'opacity-60'}
          >
            <MagnetIcon className="fill-none!" />
          </ControlButton>
        )}
      </Controls>
      {nodes.length === 0 && (
        <Panel position="top-center" className="pointer-events-none top-[40%]! text-ink-soft">
          {readOnly
            ? 'This diagram is empty.'
            : 'Drag a service from the library onto the canvas to start.'}
        </Panel>
      )}
    </ReactFlow>
  );
}

/**
 * Fits the view once for each diagram that loads. React Flow's own `fitView` prop waits for the
 * first node, so on an empty canvas it would move the node that the user just dropped.
 */
function useFitOnLoad() {
  const loads = useEditor((s) => s.loads);
  const measured = useNodesInitialized();
  const { fitView, setViewport } = useReactFlow();
  const fitted = useRef(-1);

  useEffect(() => {
    if (fitted.current === loads) return;
    if (useEditor.getState().flowNodes.length === 0) {
      fitted.current = loads;
      void setViewport({ x: 0, y: 0, zoom: 1 });
    } else if (measured) {
      fitted.current = loads;
      void fitView(fitOptions);
    }
  }, [loads, measured, fitView, setViewport]);
}

/** When the details panel opens over the selected node, slides the canvas to show the node. */
function useKeepSelectionVisible() {
  const { getViewport, setViewport } = useReactFlow();
  const selectedId = useEditor((s) => {
    const selected = s.flowNodes.filter((n) => n.selected);
    // Only services open the panel.
    return selected.length === 1 && selected[0]?.type === 'service' ? selected[0].id : undefined;
  });

  useEffect(() => {
    if (!selectedId) return;
    // Wait for the panel to take its space.
    const frame = requestAnimationFrame(() => {
      const canvas = document.querySelector('.react-flow')?.getBoundingClientRect();
      const node = document
        .querySelector(`.react-flow__node[data-id="${CSS.escape(selectedId)}"]`)
        ?.getBoundingClientRect();
      if (!canvas || !node) return;
      const hidden = node.right + 24 - canvas.right;
      if (hidden <= 0 || node.left > canvas.right + 320) return;
      const { x, y, zoom } = getViewport();
      void setViewport({ x: x - hidden, y, zoom }, { duration: 150 });
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, getViewport, setViewport]);
}
