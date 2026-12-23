import { ReactFlowProvider } from '@xyflow/react';
import { Banners } from './components/Banners';
import { Canvas } from './components/Canvas';
import { DetailsPanel } from './components/DetailsPanel';
import { DiagramSearch } from './components/DiagramSearch';
import { DialogHost } from './components/dialog';
import { DrawLayer } from './components/DrawLayer';
import { Sidebar } from './components/Sidebar';
import { StylePanel } from './components/StylePanel';
import { ToolBar } from './components/ToolBar';
import { TopBar } from './components/TopBar';
import { useShortcuts } from './components/useShortcuts';
import { useMediaQuery } from './lib/useMediaQuery';
import { useSession } from './store/session';

export function App() {
  const ready = useSession((s) => s.ready);
  if (!ready) return null;
  return (
    <ReactFlowProvider>
      <Editor />
    </ReactFlowProvider>
  );
}

function Editor() {
  // Editing needs room for both panels. Smaller screens can open and read a diagram.
  const readOnly = !useMediaQuery('(min-width: 1024px)');
  useShortcuts(readOnly);
  return (
    <div className="flex h-full flex-col">
      <TopBar readOnly={readOnly} />
      <Banners />
      <div className="relative flex min-h-0 flex-1">
        {!readOnly && <Sidebar />}
        <main className="relative min-w-0 flex-1">
          <Canvas readOnly={readOnly} />
          {!readOnly && (
            <>
              <DrawLayer />
              <StylePanel />
              <ToolBar />
            </>
          )}
          <DiagramSearch />
        </main>
        <DetailsPanel readOnly={readOnly} />
      </div>
      <DialogHost />
    </div>
  );
}
