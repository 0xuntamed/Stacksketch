import { useId, useRef, useState } from 'react';
import { findService } from '../catalog/catalog';
import { readLogoFile } from '../lib/logoFile';
import { safeUrl } from '../lib/url';
import type { DiagramEdge, DiagramNode, NodeLink } from '../model/types';
import { useEditor } from '../store/editor';
import { CloseIcon, ExternalIcon, PlusIcon, TrashIcon } from './icons';
import { Logo, serviceName } from './Logo';
import { Markdown, SafeLink } from './Markdown';

/** Details of the one selected node or connection. */
export function DetailsPanel({ readOnly }: { readOnly: boolean }) {
  const selectedId = useEditor((s) => {
    const nodes = s.flowNodes.filter((n) => n.selected);
    const edges = s.flowEdges.filter((e) => e.selected);
    return nodes.length + edges.length === 1 ? (nodes[0]?.id ?? edges[0]?.id) : undefined;
  });
  const node = useEditor((s) => s.diagram.nodes.find((n) => n.id === selectedId));
  const edge = useEditor((s) => s.diagram.edges.find((e) => e.id === selectedId));
  const select = useEditor((s) => s.select);
  if (!node && !edge) return null;

  return (
    <aside
      aria-label="Details"
      className="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-line bg-surface max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:max-h-[55%] max-lg:w-auto max-lg:border-t max-lg:border-l-0"
    >
      <div className="flex items-start gap-3 p-4 pb-0">
        {node ? <NodeHeading node={node} /> : <h2 className="flex-1 font-semibold">Connection</h2>}
        <button
          type="button"
          className="btn-icon -mt-1 -mr-2"
          aria-label="Close details"
          title="Close (Esc)"
          onClick={() => select([])}
        >
          <CloseIcon />
        </button>
      </div>
      <div className="flex flex-col gap-4 p-4">
        {node && (readOnly ? <NodeView node={node} /> : <NodeForm key={node.id} node={node} />)}
        {edge &&
          (readOnly ? <p>{edge.label || 'No label'}</p> : <EdgeForm key={edge.id} edge={edge} />)}
      </div>
    </aside>
  );
}

function NodeHeading({ node }: { node: DiagramNode }) {
  const service = findService(node.serviceId);
  return (
    <>
      <Logo
        service={service}
        custom={node.custom}
        name={node.custom?.name || node.label}
        size={40}
      />
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold wrap-anywhere">{serviceName(node)}</h2>
        {service && (
          <a
            href={service.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
          >
            Website <ExternalIcon width={12} height={12} />
          </a>
        )}
        {!service && node.serviceId !== null && (
          <p className="text-xs text-ink-soft">Not in this version's library. Its data is kept.</p>
        )}
      </div>
    </>
  );
}

function NodeView({ node }: { node: DiagramNode }) {
  return (
    <>
      <p className="font-medium">{node.label}</p>
      {node.notes.trim() ? (
        <Markdown text={node.notes} />
      ) : (
        <p className="text-ink-soft">No notes.</p>
      )}
      {node.links.length > 0 && (
        <ul className="space-y-1">
          {node.links.map((link, i) => (
            <li key={i}>
              <SafeLink url={link.url}>{link.title || link.url}</SafeLink>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function NodeForm({ node }: { node: DiagramNode }) {
  const updateNode = useEditor((s) => s.updateNode);
  const endTextEdit = useEditor((s) => s.endTextEdit);
  const [preview, setPreview] = useState(false);
  const id = useId();

  return (
    <>
      {node.serviceId === null && <CustomServiceFields node={node} />}
      <div>
        <label className="field-label" htmlFor={`${id}-label`}>
          Label
        </label>
        <input
          id={`${id}-label`}
          className="field"
          value={node.label}
          onChange={(e) => updateNode(node.id, { label: e.target.value }, `label:${node.id}`)}
          onBlur={endTextEdit}
        />
      </div>
      <div>
        <div className="mb-1 flex items-end justify-between">
          <label className="field-label mb-0" htmlFor={`${id}-notes`}>
            Notes
          </label>
          <div className="flex gap-0.5 rounded-md bg-sunken p-0.5 text-xs">
            {[false, true].map((mode) => (
              <button
                key={String(mode)}
                type="button"
                aria-pressed={preview === mode}
                className={`rounded px-2 py-0.5 ${preview === mode ? 'bg-surface font-medium' : 'text-ink-soft'}`}
                onClick={() => setPreview(mode)}
              >
                {mode ? 'Preview' : 'Write'}
              </button>
            ))}
          </div>
        </div>
        {preview ? (
          <div className="min-h-48 rounded-md border border-line px-3 py-2">
            {node.notes.trim() ? (
              <Markdown text={node.notes} />
            ) : (
              <p className="text-ink-soft">Nothing to preview yet.</p>
            )}
          </div>
        ) : (
          <textarea
            id={`${id}-notes`}
            className="field min-h-48 resize-y leading-relaxed"
            placeholder={
              'Why was this chosen?\nHow is it configured?\nWhat does it cost?\nWho owns it?\n\nMarkdown works here.'
            }
            value={node.notes}
            onChange={(e) => updateNode(node.id, { notes: e.target.value }, `notes:${node.id}`)}
            onBlur={endTextEdit}
          />
        )}
      </div>
      <LinksField node={node} />
      <DeleteButton>Delete node</DeleteButton>
    </>
  );
}

function CustomServiceFields({ node }: { node: DiagramNode }) {
  const updateNode = useEditor((s) => s.updateNode);
  const endTextEdit = useEditor((s) => s.endTextEdit);
  const [error, setError] = useState<string>();
  const file = useRef<HTMLInputElement>(null);
  const id = useId();
  const custom = node.custom ?? { name: '' };

  const rename = (name: string) =>
    updateNode(
      node.id,
      // The label follows the name until the user gives it its own text.
      { custom: { ...custom, name }, ...(node.label === custom.name && { label: name }) },
      `custom:${node.id}`,
    );

  const upload = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      const logoDataUrl = await readLogoFile(chosen);
      setError(undefined);
      updateNode(node.id, { custom: { ...custom, logoDataUrl } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The file could not be read.');
    }
  };

  return (
    <div>
      <label className="field-label" htmlFor={`${id}-name`}>
        Service name
      </label>
      <input
        id={`${id}-name`}
        className="field"
        value={custom.name}
        onChange={(e) => rename(e.target.value)}
        onBlur={endTextEdit}
      />
      <div className="mt-2 flex gap-2">
        <button type="button" className="btn" onClick={() => file.current?.click()}>
          {custom.logoDataUrl ? 'Replace logo' : 'Upload logo'}
        </button>
        {custom.logoDataUrl && (
          <button
            type="button"
            className="btn"
            onClick={() => updateNode(node.id, { custom: { name: custom.name } })}
          >
            Remove logo
          </button>
        )}
        <input
          ref={file}
          type="file"
          accept="image/png,image/svg+xml,.png,.svg"
          className="hidden"
          aria-label="Logo file"
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      <p
        className={`mt-1 text-xs ${error ? 'text-danger' : 'text-ink-soft'}`}
        role={error && 'alert'}
      >
        {error ?? 'PNG or SVG, up to 200 KB.'}
      </p>
    </div>
  );
}

function LinksField({ node }: { node: DiagramNode }) {
  const updateNode = useEditor((s) => s.updateNode);
  const endTextEdit = useEditor((s) => s.endTextEdit);
  const { links } = node;

  const change = (index: number, patch: Partial<NodeLink>, field: string) =>
    updateNode(
      node.id,
      { links: links.map((l, i) => (i === index ? { ...l, ...patch } : l)) },
      `link:${node.id}:${index}:${field}`,
    );

  return (
    <fieldset>
      <legend className="field-label">Links</legend>
      <ul className="flex flex-col gap-3">
        {links.map((link, i) => {
          const href = safeUrl(link.url);
          const invalid = link.url.trim() !== '' && !href;
          return (
            <li key={i} className="flex flex-col gap-1">
              <div className="flex gap-1">
                <input
                  className="field"
                  aria-label={`Link ${i + 1} title`}
                  placeholder="Title"
                  value={link.title}
                  onChange={(e) => change(i, { title: e.target.value }, 'title')}
                  onBlur={endTextEdit}
                />
                <button
                  type="button"
                  className="btn-icon"
                  aria-label={`Remove link ${i + 1}`}
                  title="Remove link"
                  onClick={() => updateNode(node.id, { links: links.filter((_, j) => j !== i) })}
                >
                  <TrashIcon />
                </button>
              </div>
              <div className="flex gap-1">
                <input
                  className="field"
                  aria-label={`Link ${i + 1} URL`}
                  aria-invalid={invalid}
                  placeholder="https://"
                  value={link.url}
                  onChange={(e) => change(i, { url: e.target.value }, 'url')}
                  onBlur={endTextEdit}
                />
                <a
                  className={`btn-icon ${href ? '' : 'pointer-events-none opacity-40'}`}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open link ${i + 1}`}
                  title="Open link"
                >
                  <ExternalIcon />
                </a>
              </div>
              {invalid && (
                <p className="text-xs text-danger">Start with https://, http:// or mailto:</p>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className={`btn ${links.length > 0 ? 'mt-3' : ''}`}
        onClick={() => updateNode(node.id, { links: [...links, { title: '', url: '' }] })}
      >
        <PlusIcon /> Add link
      </button>
    </fieldset>
  );
}

function EdgeForm({ edge }: { edge: DiagramEdge }) {
  const updateEdge = useEditor((s) => s.updateEdge);
  const endTextEdit = useEditor((s) => s.endTextEdit);
  const id = useId();
  return (
    <>
      <div>
        <label className="field-label" htmlFor={`${id}-label`}>
          Label
        </label>
        <input
          id={`${id}-label`}
          className="field"
          placeholder="HTTPS, publishes events"
          value={edge.label ?? ''}
          onChange={(e) => updateEdge(edge.id, { label: e.target.value }, `edge:${edge.id}`)}
          onBlur={endTextEdit}
        />
      </div>
      <fieldset>
        <legend className="field-label">Line style</legend>
        <div className="flex gap-2">
          {(['solid', 'dashed'] as const).map((style) => (
            <label
              key={style}
              className="flex flex-1 cursor-pointer items-center gap-2 rounded-md border border-line px-2.5 py-1.5 text-[13px] capitalize has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name={`${id}-style`}
                className="sr-only"
                checked={edge.style === style}
                onChange={() => updateEdge(edge.id, { style })}
              />
              <svg width="28" height="2" aria-hidden="true">
                <line
                  x2="28"
                  y1="1"
                  y2="1"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray={style === 'dashed' ? '5 4' : undefined}
                />
              </svg>
              {style}
            </label>
          ))}
        </div>
      </fieldset>
      <DeleteButton>Delete connection</DeleteButton>
    </>
  );
}

function DeleteButton({ children }: { children: string }) {
  const deleteSelection = useEditor((s) => s.deleteSelection);
  return (
    <button type="button" className="btn btn-danger self-start" onClick={deleteSelection}>
      <TrashIcon /> {children}
    </button>
  );
}
