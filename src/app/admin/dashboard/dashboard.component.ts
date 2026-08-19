import { Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="Dashboard"
      icon="dashboard"
      description="Overview of examinations, labs, and candidate activity."
    />
  `
})
export class AdminDashboardComponent {}
