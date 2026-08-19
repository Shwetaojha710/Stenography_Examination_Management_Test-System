import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'candidate/login' },
  {
    path: 'candidate',
    loadChildren: () => import('./candidate/candidate.routes').then((m) => m.CANDIDATE_ROUTES)
  },
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes').then((m) => m.ADMIN_ROUTES)
  },
  { path: '**', redirectTo: 'candidate/login' }
];
