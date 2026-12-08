import { BrowserRouter, Navigate, Route, Routes } from "react-router";

import {
  ProtectedRoute,
  PublicOnlyRoute,
  RootRedirect,
} from "../features/auth/components/RouteGuards";
import { LoginPage } from "../features/auth/pages/LoginPage";

import { WorkspaceLayout } from "../features/workspace/WorkspaceLayout";
import { ManagerDashboard } from "../features/project-manager/ManagerDashboard";
import { ProjectUpdatePage } from "../features/project-report/ProjectUpdatePage";
import { HomePage } from "../features/secretary-home/HomePage";
import { CountryPage } from "../features/country-overview/CountryPage";
import { ProgramsPage } from '../features/flagship-programs/ProgramsPage';
import { RegionsPage } from '../features/regional-overview/RegionsPage';
import { ProjectsPage } from '../features/projects/ProjectsPage';
import { FinancePage } from '../features/finance/FinancePage';
import { MeetingsPage } from '../features/meetings/MeetingsPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRole="secretary" />}>
          <Route element={<WorkspaceLayout />}>
            <Route path="/secretary" element={<HomePage />} />
            <Route path="/secretary/country" element={<CountryPage />} />
            <Route path="/secretary/programs" element={<ProgramsPage />} />
            <Route path="/secretary/regions" element={<RegionsPage />} />
            <Route path="/secretary/projects" element={<ProjectsPage />} />
            <Route path="/secretary/finance" element={<FinancePage />} />
            <Route path="/secretary/meetings" element={<MeetingsPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRole="project_manager" />}>
          <Route element={<WorkspaceLayout />}>
            <Route path="/project-manager" element={<ManagerDashboard />} />
            <Route path="/project-manager/country" element={<CountryPage />} />
            <Route path="/project-manager/programs" element={<ProgramsPage />} />
            <Route path="/project-manager/regions" element={<RegionsPage />} />
            <Route path="/project-manager/projects" element={<ProjectsPage />} />
            <Route path="/project-manager/projects/:projectId/update" element={<ProjectUpdatePage />} />
            <Route path="/project-manager/finance" element={<FinancePage />} />
            <Route path="/project-manager/meetings" element={<MeetingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
