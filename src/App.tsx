import { useState } from 'react';
import { HashRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { TaskFormsProvider } from './features/task-forms/TaskFormsContext';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PendingPage } from './pages/PendingPage';
import { ResidenceDetailPage } from './pages/ResidenceDetailPage';
import { ResidencesPage } from './pages/ResidencesPage';
import { SettingsPage } from './pages/SettingsPage';
import { DataProvider } from './store/DataContext';
import { createDexieRepository } from './store/dexieRepository';
import { createMemoryRepository } from './store/repository';

const Router = import.meta.env.MODE === 'artifact' ? MemoryRouter : HashRouter;

export function App() {
  // Datos guardados en el dispositivo (IndexedDB). El visor de artifacts no permite
  // guardar: ahí se usa memoria directamente.
  const [repository] = useState(() =>
    import.meta.env.MODE === 'artifact' ? createMemoryRepository() : createDexieRepository(),
  );

  return (
    <DataProvider repository={repository}>
      {/* HashRouter: funciona en cualquier hosting estático sin reescrituras de servidor.
          En el build "artifact" se usa MemoryRouter (el visor de Claude no admite #/rutas). */}
      <Router>
        <TaskFormsProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<HomePage />} />
              <Route path="residencias" element={<ResidencesPage />} />
              <Route path="residencias/:residenceId" element={<ResidenceDetailPage />} />
              <Route path="pendiente" element={<PendingPage />} />
              <Route path="ajustes" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </TaskFormsProvider>
      </Router>
    </DataProvider>
  );
}
