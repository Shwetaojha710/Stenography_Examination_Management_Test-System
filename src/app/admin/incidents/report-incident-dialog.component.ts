import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { IncidentOptions, IncidentSystem, ReportIncidentPayload } from './incident.models';

@Component({
  selector: 'app-report-incident-dialog',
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
    <h2 mat-dialog-title>Report technical incident</h2>
    <mat-dialog-content>
      <form [formGroup]="form">
        <mat-form-field appearance="outline">
          <mat-label>Candidate</mat-label>
          <mat-select formControlName="candidateId">
            @for (candidate of data.candidates; track candidate.id) {
              <mat-option [value]="candidate.id">
                {{ candidate.rollNumber }} — {{ candidate.fullName }}
              </mat-option>
            }
          </mat-select>
        </mat-form-field>
        <p class="hint">Current system: {{ currentSystemLabel }}</p>
        <mat-form-field appearance="outline">
          <mat-label>Issue</mat-label>
          <mat-select formControlName="issueType">
            @for (issue of data.issueTypes; track issue.id) {
              <mat-option [value]="issue.id">{{ issue.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>New system</mat-label>
          <mat-select formControlName="newSystemId">
            <mat-option value="">Assign later</mat-option>
            @for (system of replacementSystems; track system.id) {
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
        Report
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    form { display: grid; gap: 0.15rem; min-width: 380px; padding-top: 0.35rem; }
    .hint { margin: 0 0 0.5rem; color: var(--mat-sys-on-surface-variant); font-size: 0.9rem; }
  `
})
export class ReportIncidentDialogComponent {
  readonly dialogRef = inject(MatDialogRef<ReportIncidentDialogComponent, ReportIncidentPayload>);
  readonly data = inject<IncidentOptions>(MAT_DIALOG_DATA);
  private readonly formBuilder = inject(FormBuilder);
  readonly form = this.formBuilder.nonNullable.group({
    candidateId: ['', Validators.required],
    issueType: ['', Validators.required],
    newSystemId: [''],
    remarks: ['']
  });

  get selectedCandidate() {
    return this.data.candidates.find((item) => item.id === this.form.controls.candidateId.value) || null;
  }

  get currentSystemLabel(): string {
    const system = this.selectedCandidate?.currentSystem;
    if (!system) {
      return 'Not assigned';
    }
    return system.systemCode + (system.seatNumber ? ` / seat ${system.seatNumber}` : '');
  }

  get replacementSystems(): IncidentSystem[] {
    const labId = this.selectedCandidate?.labId;
    const currentId = this.selectedCandidate?.currentSystem?.id;
    return this.data.systems.filter((system) => {
      if (currentId && system.id === currentId) {
        return false;
      }
      return !labId || system.labId === labId;
    });
  }

  confirm(): void {
    if (this.form.invalid) {
      return;
    }
    const value = this.form.getRawValue();
    this.dialogRef.close({
      candidateId: value.candidateId,
      issueType: value.issueType as ReportIncidentPayload['issueType'],
      remarks: value.remarks.trim() || null,
      newSystemId: value.newSystemId || null
    });
  }
}
