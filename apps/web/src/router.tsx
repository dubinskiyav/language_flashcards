import { createBrowserRouter } from 'react-router-dom';

import { App } from './App';
import { RequireAuth } from './auth/RequireAuth';
import { LibraryPage } from './pages/LibraryPage';
import { LoginPage } from './pages/LoginPage';
import { ModuleEditPage } from './pages/ModuleEditPage';
import { ModulePage } from './pages/ModulePage';
import { ModulesPage } from './pages/ModulesPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { StudyPage } from './pages/StudyPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'verify-email', element: <VerifyEmailPage /> },
      {
        element: <RequireAuth />,
        children: [
          { index: true, element: <ModulesPage /> },
          { path: 'library', element: <LibraryPage /> },
          { path: 'modules/:moduleId', element: <ModulePage /> },
          { path: 'modules/:moduleId/study', element: <StudyPage /> },
          { path: 'modules/:moduleId/edit', element: <ModuleEditPage /> },
          { path: 'profile', element: <ProfilePage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

