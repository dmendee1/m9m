import { useCallback } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  MarkerType,
  useReactFlow,
  type DefaultEdgeOptions,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useEditorStore } from '../../store/workflow-editor.store';
import { M9MNode } from '../nodes/M9MNode';
import { CATEGORY_COLORS, toNodeData, type M9MNodeData } from '../../lib/node-data';
import type { NodeDefinition } from '@m9m/shared-types';

const nodeTypes = { m9mNode: M9MNode };

const defaultEdgeOptions: DefaultEdgeOptions = {
  type: 'smoothstep',
  animated: true,
  markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
  style: { strokeWidth: 2, stroke: '#94a3b8' },
};

function CanvasInner() {
  const { nodes, edges, onNodesChange, onEdgesChange, onConnect, selectNode, addNode } =
    useEditorStore();
  const { screenToFlowPosition } = useReactFlow();

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: { id: string }) => selectNode(node.id),
    [selectNode],
  );

  const onPaneClick = useCallback(() => selectNode(null), [selectNode]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  // Drop a node from the palette at the cursor position
  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const raw = e.dataTransfer.getData('application/m9m-node');
      if (!raw) return;

      let def: NodeDefinition;
      try {
        def = JSON.parse(raw) as NodeDefinition;
      } catch {
        return;
      }

      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addNode({
        id: `${def.type}-${Date.now()}`,
        type: 'm9mNode',
        position,
        data: toNodeData(def) as unknown as Record<string, unknown>,
      });
    },
    [screenToFlowPosition, addNode],
  );

  return (
    <div
      className="workflow-canvas"
      style={{ width: '100%', height: '100%' }}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        deleteKeyCode={['Backspace', 'Delete']}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#cbd5e1" />
        <Controls showInteractive={false} />
        <MiniMap
          nodeStrokeWidth={2}
          zoomable
          pannable
          nodeColor={(n) => {
            const d = n.data as M9MNodeData;
            return d?.color ?? CATEGORY_COLORS[d?.category] ?? '#94a3b8';
          }}
        />
      </ReactFlow>
    </div>
  );
}

export function WorkflowCanvas() {
  // ReactFlowProvider gives CanvasInner access to screenToFlowPosition()
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
