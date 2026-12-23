import { Handle, Position, type NodeProps } from '@xyflow/react';
import { memo, useState } from 'react';
import { findService } from '../catalog/catalog';
import { NODE_MIN_HEIGHT, NODE_WIDTH } from '../model/diagram';
import type { ServiceFlowNode } from '../model/flow';
import { useEditor } from '../store/editor';
import { NoteIcon } from './icons';
import { Logo, serviceName } from './Logo';

const handles = [
  ['top', Position.Top],
  ['right', Position.Right],
  ['bottom', Position.Bottom],
  ['left', Position.Left],
] as const;

export const ServiceNode = memo(function ServiceNode({
  id,
  data,
  draggable,
  isConnectable,
}: NodeProps<ServiceFlowNode>) {
  const { node } = data;
  const [editing, setEditing] = useState(false);
  const updateNode = useEditor((s) => s.updateNode);
  const service = findService(node.serviceId);
  const unknown = node.serviceId !== null && !service;

  const finish = (label: string) => {
    setEditing(false);
    if (label !== node.label) updateNode(id, { label });
  };

  return (
    <div
      className="service-card relative flex flex-col items-center justify-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-3"
      style={{ width: NODE_WIDTH, minHeight: NODE_MIN_HEIGHT }}
      title={unknown ? `${serviceName(node)} is not in this version's library` : undefined}
      onDoubleClick={() => draggable && setEditing(true)}
    >
      <Logo
        service={service}
        custom={node.custom}
        name={node.custom?.name || node.label}
        size={52}
      />
      {editing ? (
        <input
          className="nodrag nopan w-full rounded border border-accent bg-surface px-1 text-center text-[13px] font-medium"
          aria-label="Label"
          defaultValue={node.label}
          autoFocus
          onFocus={(e) => e.target.select()}
          onBlur={(e) => finish(e.target.value)}
          onKeyDown={(e) => {
            // Keep Delete, arrows and Escape away from the canvas while typing.
            e.stopPropagation();
            if (e.key === 'Enter') finish(e.currentTarget.value);
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <span className="w-full text-center text-[13px] leading-tight font-medium wrap-anywhere">
          {node.label || <span className="text-ink-soft">No label</span>}
        </span>
      )}
      {node.notes.trim() !== '' && (
        <span
          className="absolute top-1.5 right-1.5 text-accent"
          role="img"
          aria-label="Has notes"
          title="Has notes"
        >
          <NoteIcon width={14} height={14} />
        </span>
      )}
      {handles.map(([side, position]) => (
        <Handle
          key={side}
          id={side}
          type="source"
          position={position}
          isConnectable={isConnectable}
        />
      ))}
    </div>
  );
});
