import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CandidateAdminService } from '../candidate-admin.service';
import { AdminCandidate } from '../candidate.models';
import { ConfirmDialogComponent } from '../confirm-dialog.component';

@Component({
  selector: 'app-candidate-detail',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    TitleCasePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    MatDialogModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './candidate-detail.component.html',
  styleUrl: './candidate-detail.component.scss'
})
export class CandidateDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly candidateService = inject(CandidateAdminService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  candidate: AdminCandidate | null = null;
  loading = true;
  errorMessage = '';

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading = false;
      this.errorMessage = 'Candidate not found';
      return;
    }
    this.load(id);
  }

  deactivate(): void {
    if (!this.candidate) {
      return;
    }

    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Deactivate candidate',
          message: `Deactivate ${this.candidate.fullName}? They will not be able to log in.`,
          confirmLabel: 'Deactivate'
        }
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed || !this.candidate) {
          return;
        }

        this.candidateService.deactivate(this.candidate.id).subscribe({
          next: (candidate) => {
            this.candidate = candidate;
            this.snackBar.open('Candidate deactivated.', 'Dismiss', { duration: 3000 });
          },
          error: (error: Error) => {
            this.snackBar.open(error.message, 'Dismiss', { duration: 4000 });
          }
        });
      });
  }

  private load(id: string): void {
    this.candidateService.getById(id).subscribe({
      next: (candidate) => {
        this.candidate = candidate;
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }
}
