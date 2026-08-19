import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { AudioType } from './audio-admin.service';

export interface AssignAudioDialogData {
  filename: string;
  examId: string | null;
  audioType: AudioType;
  exams: { id: string; name: string; code: string }[];
}

export interface AssignAudioDialogResult {
  examId: string | null;
  audioType: AudioType;
}

@Component({
  selector: 'app-assign-audio-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Assign audio</h2>
    <mat-dialog-content>
      <p>{{ data.filename }}</p>
      <form [formGroup]="form">
        <mat-form-field appearance="outline">
          <mat-label>Audio type</mat-label>
          <mat-select formControlName="audioType">
            <mat-option value="DEMO">DEMO</mat-option>
            <mat-option value="ACTUAL">ACTUAL</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Exam</mat-label>
          <mat-select formControlName="examId">
            <mat-option value="">Unassigned</mat-option>
            @for (exam of data.exams; track exam.id) {
              <mat-option [value]="exam.id">{{ exam.name }} ({{ exam.code }})</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancel</button>
      <button mat-flat-button color="primary" type="button" (click)="confirm()">Assign</button>
    </mat-dialog-actions>
  `,
  styles: `
    form { display: grid; gap: 0.25rem; min-width: 320px; padding-top: 0.5rem; }
    p { margin: 0 0 0.5rem; color: var(--mat-sys-on-surface-variant); }
  `
})
export class AssignAudioDialogComponent {
  readonly dialogRef = inject(MatDialogRef<AssignAudioDialogComponent, AssignAudioDialogResult>);
  readonly data = inject<AssignAudioDialogData>(MAT_DIALOG_DATA);
  private readonly formBuilder = inject(FormBuilder);
  readonly form = this.formBuilder.nonNullable.group({
    examId: [this.data.examId || ''],
    audioType: [this.data.audioType]
  });

  confirm(): void {
    const value = this.form.getRawValue();
    this.dialogRef.close({
      examId: value.examId || null,
      audioType: value.audioType
    });
  }
}
