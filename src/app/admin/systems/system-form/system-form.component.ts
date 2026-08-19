import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { SYSTEM_STATUSES, SystemAdminService } from '../system-admin.service';

@Component({
  selector: 'app-system-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatSnackBarModule
  ],
  templateUrl: './system-form.component.html',
  styleUrl: './system-form.component.scss'
})
export class SystemFormComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly systemService = inject(SystemAdminService);
  private readonly snackBar = inject(MatSnackBar);

  readonly statuses = SYSTEM_STATUSES;
  readonly form = this.formBuilder.nonNullable.group({
    labId: ['', Validators.required],
    systemNumber: ['', Validators.required],
    seatNumber: [''],
    ipAddress: [''],
    status: ['AVAILABLE' as string, Validators.required]
  });

  labs: { id: string; name: string; code: string }[] = [];
  isEdit = false;
  systemId: string | null = null;
  saving = false;
  errorMessage = '';

  ngOnInit(): void {
    this.systemId = this.route.snapshot.paramMap.get('id');
    this.isEdit = this.router.url.includes('/edit/');
    this.systemService.getOptions().subscribe({
      next: (options) => {
        this.labs = options.labs;
      }
    });

    if (this.isEdit && this.systemId) {
      this.systemService.getById(this.systemId).subscribe({
        next: (system) => this.form.patchValue({
          labId: system.labId,
          systemNumber: system.systemNumber,
          seatNumber: system.seatNumber || '',
          ipAddress: system.ipAddress || '',
          status: system.status
        }),
        error: (error: Error) => {
          this.errorMessage = error.message;
        }
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    const value = this.form.getRawValue();
    const payload = {
      labId: value.labId,
      systemNumber: value.systemNumber.trim(),
      seatNumber: value.seatNumber.trim() || null,
      ipAddress: value.ipAddress.trim() || null,
      status: value.status
    };
    const request$ = this.isEdit && this.systemId
      ? this.systemService.update(this.systemId, payload)
      : this.systemService.create(payload);
    request$.subscribe({
      next: (system) => {
        this.snackBar.open(this.isEdit ? 'System updated.' : 'System created.', 'Dismiss', { duration: 3000 });
        void this.router.navigate(['/admin/systems', system.id]);
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.saving = false;
      }
    });
  }
}
