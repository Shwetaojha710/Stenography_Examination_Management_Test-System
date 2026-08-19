import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { IncidentSystem, TechnicalIncident } from './incident.models';

export interface ReplaceSystemDialogData {
  incident: TechnicalIncident;
  systems: IncidentSystem[];
}

export interface ReplaceSystemDialogResult {
  newSystemId: string;
  remarks: string | null;
}

@Component({
  selector: 'app-replace-system-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule
  ],
  template: `
    <h2 mat-dialog-title>Replace system</h2>
    <mat-dialog-content>
      <p>
        {{ data.incident.candidate?.rollNumber }} — {{ data.incident.candidate?.fullName }}
        currently on {{ data.incident.currentSystem?.systemCode || 'unassigned system' }}.
      </p>
      <form [formGroup]="form">
        <mat-form-field appearance="outline">
          <mat-label>New system</mat-label>
          <mat-select formControlName="newSystemId">
            @for (system of data.systems; track system.id) {
              <mat-option [value]="system.id">
                {{ system.systemCode }}{{ system.seatNumber ? ' / seat ' + system.seatNumber : '' }}
              </mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Remarks</mat-label>
          <textarea matInput rows="3" formControlName="remarks"></textarea>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancel</button>
      <button mat-flat-button color="primary" type="button" [disabled]="form.invalid" (click)="confirm()">
        Replace and restore
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    form { display: grid; gap: 0.15rem; min-width: 360px; padding-top: 0.35rem; }
    p { margin: 0 0 0.75rem; color: var(--mat-sys-on-surface-variant); }
  `
})
export class ReplaceSystemDialogComponent {
  readonly dialogRef = inject(MatDialogRef<ReplaceSystemDialogComponent, ReplaceSystemDialogResult>);
  readonly data = inject<ReplaceSystemDialogData>(MAT_DIALOG_DATA);
  private readonly formBuilder = inject(FormBuilder);
  readonly form = this.formBuilder.nonNullable.group({
    newSystemId: ['', Validators.required],
    remarks: ['']
  });

  confirm(): void {
    if (this.form.invalid) {
      return;
    }
    const value = this.form.getRawValue();
    this.dialogRef.close({
      newSystemId: value.newSystemId,
      remarks: value.remarks.trim() || null
    });
  }
}
