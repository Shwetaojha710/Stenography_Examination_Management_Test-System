import { Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder.component';

@Component({
  selector: 'app-admin-attendance',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="Attendance"
      icon="how_to_reg"
      description="Record and review candidate attendance."
    />
  `
})
export class AdminAttendanceComponent {}
