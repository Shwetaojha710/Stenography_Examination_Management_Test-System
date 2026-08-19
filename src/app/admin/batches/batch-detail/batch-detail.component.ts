import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AdminBatch, BatchAdminService, BatchCandidate } from '../batch-admin.service';
import { ConfirmDialogComponent } from '../../candidates/confirm-dialog.component';

@Component({
  selector: 'app-batch-detail',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TitleCasePipe,
    MatCardModule,
    MatButtonModule,
    MatListModule,
    MatSnackBarModule,
    MatDialogModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './batch-detail.component.html',
  styleUrl: './batch-detail.component.scss'
})
export class BatchDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly batchService = inject(BatchAdminService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly formBuilder = inject(FormBuilder);

  batch: AdminBatch | null = null;
  allCandidates: BatchCandidate[] = [];
  loading = true;
  errorMessage = '';
  savingAssignments = false;
  readonly assignmentForm = this.formBuilder.nonNullable.group({
    candidateIds: [[] as string[]]
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading = false;
      this.errorMessage = 'Batch not found';
      return;
    }
    this.load(id);
  }

  assign(): void {
    if (!this.batch || this.batch.status === 'closed') {
      return;
    }
    this.savingAssignments = true;
    this.batchService.assignCandidates(this.batch.id, this.assignmentForm.getRawValue().candidateIds).subscribe({
      next: (batch) => {
        this.batch = batch;
        this.savingAssignments = false;
        this.snackBar.open('Candidates assigned.', 'Dismiss', { duration: 3000 });
      },
      error: (error: Error) => {
        this.savingAssignments = false;
        this.snackBar.open(error.message, 'Dismiss', { duration: 4000 });
      }
    });
  }

  closeBatch(): void {
    if (!this.batch) {
      return;
    }
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Close batch',
          message: `Close ${this.batch.name}? Candidates can no longer be assigned.`,
          confirmLabel: 'Close batch'
        }
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed || !this.batch) {
          return;
        }
        this.batchService.close(this.batch.id).subscribe({
          next: (batch) => {
            this.batch = batch;
            this.assignmentForm.disable();
            this.snackBar.open('Batch closed.', 'Dismiss', { duration: 3000 });
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }

  private load(id: string): void {
    forkJoin({
      options: this.batchService.getOptions(),
      batch: this.batchService.getById(id)
    }).subscribe({
      next: ({ options, batch }) => {
        this.allCandidates = options.candidates;
        this.batch = batch;
        this.assignmentForm.patchValue({
          candidateIds: batch.candidates.map((candidate) => candidate.id)
        });
        if (batch.status === 'closed') {
          this.assignmentForm.disable();
        } else {
          this.assignmentForm.enable();
        }
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }
}
