import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AdminExam, ExamAdminService } from '../exam-admin.service';
import { ConfirmDialogComponent } from '../../candidates/confirm-dialog.component';

@Component({
  selector: 'app-exam-detail',
  standalone: true,
  imports: [
    RouterLink,
    TitleCasePipe,
    MatCardModule,
    MatButtonModule,
    MatSnackBarModule,
    MatDialogModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './exam-detail.component.html',
  styleUrl: './exam-detail.component.scss'
})
export class ExamDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly examService = inject(ExamAdminService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  exam: AdminExam | null = null;
  loading = true;
  errorMessage = '';

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading = false;
      this.errorMessage = 'Exam not found';
      return;
    }
    this.load(id);
  }

  toggleActive(): void {
    if (!this.exam) {
      return;
    }
    const activating = !this.exam.isActive;
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: activating ? 'Activate exam' : 'Deactivate exam',
          message: activating
            ? `Activate ${this.exam.name}?`
            : `Deactivate ${this.exam.name}? It will no longer be available for new batches.`,
          confirmLabel: activating ? 'Activate' : 'Deactivate'
        }
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed || !this.exam) {
          return;
        }
        const request$ = activating
          ? this.examService.activate(this.exam.id)
          : this.examService.deactivate(this.exam.id);
        request$.subscribe({
          next: (exam) => {
            this.exam = exam;
            this.snackBar.open(activating ? 'Exam activated.' : 'Exam deactivated.', 'Dismiss', { duration: 3000 });
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }

  private load(id: string): void {
    this.examService.getById(id).subscribe({
      next: (exam) => {
        this.exam = exam;
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }
}
