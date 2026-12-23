import { findService } from '../catalog/catalog';
import { createNode, NODE_MIN_HEIGHT, NODE_WIDTH } from '../model/diagram';
import type { DiagramNode } from '../model/types';

export const DRAG_TYPE = 'application/x-tech-diagrams-service';
/** Library id of the "Custom service" item. It is not a catalog service. */
export const CUSTOM_ITEM = 'custom';

/** Creates the node for a library item, centered on a canvas point. */
export function nodeFromLibrary(
  item: string,
  center: { x: number; y: number },
): DiagramNode | undefined {
  const position = { x: center.x - NODE_WIDTH / 2, y: center.y - NODE_MIN_HEIGHT / 2 };
  if (item === CUSTOM_ITEM) return createNode({ custom: { name: 'Custom service' } }, position);
  const service = findService(item);
  return service && createNode(service, position);
}
