import { create } from 'zustand';
import { DEFAULT_STYLE, type ShapeStyle } from '../model/shapes';

export type Tool = 'select' | 'box' | 'text';

type Tools = {
  tool: Tool;
  /** The look of the next shape. It follows the last choice in the style panel. */
  style: ShapeStyle;
  /** The shape whose text is being edited. */
  editingId: string | null;
};

export const useTools = create<Tools>()(() => ({
  tool: 'select',
  style: DEFAULT_STYLE,
  editingId: null,
}));

export const setTool = (tool: Tool) => useTools.setState({ tool });
export const editShape = (editingId: string | null) => useTools.setState({ editingId });
