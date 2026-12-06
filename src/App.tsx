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
import { createMemoryRepository } from './store/repository';

const Router = import.meta.env.MODE === 'artifact' ? MemoryRouter : HashRouter;

export function App() {
  // FASE 1: repositorio en memoria. Fase 2: sustituir por el repositorio Dexie.
  const [repository] = useState(createMemoryRepository);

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
