import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AsyncPipe, TitleCasePipe } from '@angular/common';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService } from '../../core/services/auth.service';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';

interface AdminNavItem {
  path: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    AsyncPipe,
    TitleCasePipe,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
    InitialsPipe
  ],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss'
})
export class AdminLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly currentUser$ = this.authService.currentUser$;

  readonly navItems: AdminNavItem[] = [
    { path: '/admin/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { path: '/admin/candidates', label: 'Candidates', icon: 'people' },
    { path: '/admin/batches', label: 'Batches', icon: 'groups' },
    { path: '/admin/labs', label: 'Labs', icon: 'domain' },
    { path: '/admin/systems', label: 'Systems', icon: 'devices' },
    { path: '/admin/exams', label: 'Exams', icon: 'assignment' },
    { path: '/admin/audio', label: 'Audio', icon: 'graphic_eq' },
    { path: '/admin/attendance', label: 'Attendance', icon: 'how_to_reg' },
    { path: '/admin/monitoring', label: 'Monitoring', icon: 'monitor' },
    { path: '/admin/incidents', label: 'Incidents', icon: 'report_problem' },
    { path: '/admin/reports', label: 'Reports', icon: 'bar_chart' },
    { path: '/admin/audit-logs', label: 'Audit Logs', icon: 'history' }
  ];

  logout(): void {
    this.authService.logout();
    void this.router.navigate(['/admin/login']);
  }
}
