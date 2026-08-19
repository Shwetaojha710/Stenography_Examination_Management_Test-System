import { Routes } from '@angular/router';
import { AdminAuthGuard } from '../core/guards/admin-auth.guard';
import { AdminLayoutComponent } from '../layouts/admin-layout/admin-layout.component';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./auth/login/admin-login.component').then((m) => m.AdminLoginComponent)
  },
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [AdminAuthGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./dashboard/dashboard.component').then((m) => m.AdminDashboardComponent)
      },
      {
        path: 'candidates',
        loadComponent: () =>
          import('./candidates/candidates.component').then((m) => m.AdminCandidatesComponent)
      },
      {
        path: 'candidates/add',
        loadComponent: () =>
          import('./candidates/candidate-form/candidate-form.component').then(
            (m) => m.CandidateFormComponent
          )
      },
      {
        path: 'candidates/edit/:id',
        loadComponent: () =>
          import('./candidates/candidate-form/candidate-form.component').then(
            (m) => m.CandidateFormComponent
          )
      },
      {
        path: 'candidates/:id',
        loadComponent: () =>
          import('./candidates/candidate-detail/candidate-detail.component').then(
            (m) => m.CandidateDetailComponent
          )
      },
      {
        path: 'batches',
        loadComponent: () =>
          import('./batches/batches.component').then((m) => m.AdminBatchesComponent)
      },
      {
        path: 'batches/add',
        loadComponent: () =>
          import('./batches/batch-form/batch-form.component').then((m) => m.BatchFormComponent)
      },
      {
        path: 'batches/edit/:id',
        loadComponent: () =>
          import('./batches/batch-form/batch-form.component').then((m) => m.BatchFormComponent)
      },
      {
        path: 'batches/:id',
        loadComponent: () =>
          import('./batches/batch-detail/batch-detail.component').then((m) => m.BatchDetailComponent)
      },
      {
        path: 'labs',
        loadComponent: () =>
          import('./labs/labs.component').then((m) => m.AdminLabsComponent)
      },
      {
        path: 'labs/add',
        loadComponent: () =>
          import('./labs/lab-form/lab-form.component').then((m) => m.LabFormComponent)
      },
      {
        path: 'labs/edit/:id',
        loadComponent: () =>
          import('./labs/lab-form/lab-form.component').then((m) => m.LabFormComponent)
      },
      {
        path: 'labs/:id',
        loadComponent: () =>
          import('./labs/lab-detail/lab-detail.component').then((m) => m.LabDetailComponent)
      },
      {
        path: 'systems',
        loadComponent: () =>
          import('./systems/systems.component').then((m) => m.AdminSystemsComponent)
      },
      {
        path: 'systems/add',
        loadComponent: () =>
          import('./systems/system-form/system-form.component').then((m) => m.SystemFormComponent)
      },
      {
        path: 'systems/edit/:id',
        loadComponent: () =>
          import('./systems/system-form/system-form.component').then((m) => m.SystemFormComponent)
      },
      {
        path: 'systems/:id',
        loadComponent: () =>
          import('./systems/system-detail/system-detail.component').then(
            (m) => m.SystemDetailComponent
          )
      },
      {
        path: 'exams',
        loadComponent: () =>
          import('./exams/exams.component').then((m) => m.AdminExamsComponent)
      },
      {
        path: 'exams/add',
        loadComponent: () =>
          import('./exams/exam-form/exam-form.component').then((m) => m.ExamFormComponent)
      },
      {
        path: 'exams/edit/:id',
        loadComponent: () =>
          import('./exams/exam-form/exam-form.component').then((m) => m.ExamFormComponent)
      },
      {
        path: 'exams/:id',
        loadComponent: () =>
          import('./exams/exam-detail/exam-detail.component').then((m) => m.ExamDetailComponent)
      },
      {
        path: 'audio',
        loadComponent: () =>
          import('./audio/audio.component').then((m) => m.AdminAudioComponent)
      },
      {
        path: 'attendance',
        loadComponent: () =>
          import('./attendance/attendance.component').then((m) => m.AdminAttendanceComponent)
      },
      {
        path: 'monitoring',
        loadComponent: () =>
          import('./monitoring/monitoring.component').then((m) => m.AdminMonitoringComponent)
      },
      {
        path: 'incidents',
        loadComponent: () =>
          import('./incidents/incidents.component').then((m) => m.AdminIncidentsComponent)
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./reports/reports.component').then((m) => m.AdminReportsComponent)
      },
      {
        path: 'audit-logs',
        loadComponent: () =>
          import('./audit-logs/audit-logs.component').then((m) => m.AdminAuditLogsComponent)
      }
    ]
  }
];
