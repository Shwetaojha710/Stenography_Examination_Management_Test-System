import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { LabAdminService } from '../lab-admin.service';

@Component({
  selector: 'app-lab-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatSnackBarModule
  ],
  templateUrl: './lab-form.component.html',
  styleUrl: './lab-form.component.scss'
})
export class LabFormComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly labService = inject(LabAdminService);
  private readonly snackBar = inject(MatSnackBar);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    code: [''],
    location: [''],
    capacity: [20, [Validators.required, Validators.min(1)]],
    isActive: [true]
  });

  isEdit = false;
  labId: string | null = null;
  saving = false;
  errorMessage = '';

  ngOnInit(): void {
    this.labId = this.route.snapshot.paramMap.get('id');
    this.isEdit = this.router.url.includes('/edit/');
    if (this.isEdit && this.labId) {
      this.labService.getById(this.labId).subscribe({
        next: (lab) => this.form.patchValue({
          name: lab.name,
          code: lab.code,
          location: lab.location || '',
          capacity: lab.capacity,
          isActive: lab.isActive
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
      name: value.name.trim(),
      code: value.code.trim() || undefined,
      location: value.location.trim() || null,
      capacity: Number(value.capacity),
      isActive: value.isActive
    };
    const request$ = this.isEdit && this.labId
      ? this.labService.update(this.labId, payload)
      : this.labService.create(payload);
    request$.subscribe({
      next: (lab) => {
        this.snackBar.open(this.isEdit ? 'Lab updated.' : 'Lab created.', 'Dismiss', { duration: 3000 });
        void this.router.navigate(['/admin/labs', lab.id]);
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.saving = false;
      }
    });
  }
}
