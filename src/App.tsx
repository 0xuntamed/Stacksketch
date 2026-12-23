import { ReactFlowProvider } from '@xyflow/react';
import { Banners } from './components/Banners';
import { Canvas } from './components/Canvas';
import { DetailsPanel } from './components/DetailsPanel';
import { DialogHost } from './components/dialog';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { useShortcuts } from './components/useShortcuts';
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
  useShortcuts();
  return (
    <div className="flex h-full flex-col">
      <TopBar readOnly={false} />
      <Banners />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="relative min-w-0 flex-1">
          <Canvas readOnly={false} />
        </main>
        <DetailsPanel readOnly={false} />
      </div>
      <DialogHost />
    </div>
  );
}
