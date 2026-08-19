import { Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime } from 'rxjs/operators';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  AdminAudio,
  AUDIO_TYPES,
  AudioAdminService,
  AudioOptions,
  AudioType
} from './audio-admin.service';
import { AssignAudioDialogComponent } from './assign-audio-dialog.component';
import { ConfirmDialogComponent } from '../candidates/confirm-dialog.component';

@Component({
  selector: 'app-admin-audio',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatSnackBarModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ],
  templateUrl: './audio.component.html',
  styleUrl: './audio.component.scss'
})
export class AdminAudioComponent implements OnInit {
  private readonly audioService = inject(AudioAdminService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  @ViewChild('replaceInput') replaceInput?: ElementRef<HTMLInputElement>;

  readonly displayedColumns = ['filename', 'audioType', 'exam', 'size', 'player', 'actions'];
  readonly audioTypes = AUDIO_TYPES;
  readonly acceptTypes = '.mp3,.wav,.ogg,.webm,.m4a,.aac,.flac,audio/*';
  readonly filters = this.formBuilder.nonNullable.group({
    search: [''],
    audioType: [''],
    examId: ['']
  });
  readonly uploadForm = this.formBuilder.nonNullable.group({
    audioType: ['DEMO' as AudioType, Validators.required],
    examId: [''],
    fileName: ['']
  });

  options: AudioOptions | null = null;
  files: AdminAudio[] = [];
  total = 0;
  page = 1;
  pageSize = 10;
  loading = false;
  uploading = false;
  selectedFile: File | null = null;
  replaceTargetId: string | null = null;
  errorMessage = '';

  ngOnInit(): void {
    this.audioService.getOptions().subscribe({
      next: (options) => {
        this.options = options;
      }
    });
    this.filters.valueChanges.pipe(debounceTime(300)).subscribe(() => {
      this.page = 1;
      this.load();
    });
    this.load();
  }

  load(): void {
    this.loading = true;
    this.audioService.list({ ...this.filters.getRawValue(), page: this.page, pageSize: this.pageSize }).subscribe({
      next: (response) => {
        this.files = response.data;
        this.total = response.total;
        this.page = response.page;
        this.pageSize = response.pageSize;
        this.loading = false;
      },
      error: (error: Error) => {
        this.loading = false;
        this.snackBar.open(error.message, 'Dismiss', { duration: 4000 });
      }
    });
  }

  onPage(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.load();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    this.selectedFile = file;
    this.uploadForm.patchValue({ fileName: file?.name || '' });
    this.errorMessage = this.validateFile(file);
  }

  upload(): void {
    if (!this.selectedFile || this.uploading) {
      this.errorMessage = this.selectedFile ? '' : 'Choose an audio file to upload.';
      return;
    }
    const validationError = this.validateFile(this.selectedFile);
    if (validationError) {
      this.errorMessage = validationError;
      return;
    }
    this.uploading = true;
    this.errorMessage = '';
    const value = this.uploadForm.getRawValue();
    this.audioService.upload(this.selectedFile, value.audioType, value.examId || null).subscribe({
      next: () => {
        this.uploading = false;
        this.selectedFile = null;
        this.uploadForm.patchValue({ fileName: '', examId: '', audioType: 'DEMO' });
        this.snackBar.open('Audio uploaded.', 'Dismiss', { duration: 3000 });
        this.load();
      },
      error: (error: Error) => {
        this.uploading = false;
        this.errorMessage = error.message;
      }
    });
  }

  startReplace(audio: AdminAudio): void {
    this.replaceTargetId = audio.id;
    this.replaceInput?.nativeElement.click();
  }

  onReplaceSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const id = this.replaceTargetId;
    input.value = '';
    this.replaceTargetId = null;
    if (!file || !id) {
      return;
    }
    const validationError = this.validateFile(file);
    if (validationError) {
      this.snackBar.open(validationError, 'Dismiss', { duration: 4000 });
      return;
    }
    this.audioService.replace(id, file).subscribe({
      next: () => {
        this.snackBar.open('Audio replaced.', 'Dismiss', { duration: 3000 });
        this.load();
      },
      error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
    });
  }

  assign(audio: AdminAudio): void {
    this.dialog
      .open(AssignAudioDialogComponent, {
        data: {
          filename: audio.originalFilename,
          examId: audio.examId,
          audioType: audio.audioType,
          exams: this.options?.exams || []
        }
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }
        this.audioService.assign(audio.id, result).subscribe({
          next: () => {
            this.snackBar.open('Audio assignment saved.', 'Dismiss', { duration: 3000 });
            this.load();
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }

  delete(audio: AdminAudio): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Delete audio',
          message: `Delete ${audio.originalFilename}? This removes the file from server storage.`,
          confirmLabel: 'Delete'
        }
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        this.audioService.delete(audio.id).subscribe({
          next: () => {
            this.snackBar.open('Audio deleted.', 'Dismiss', { duration: 3000 });
            this.load();
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  maxSizeLabel(): string {
    const bytes = this.options?.maxFileSizeBytes || 50 * 1024 * 1024;
    return `${Math.round(bytes / (1024 * 1024))} MB`;
  }

  private validateFile(file: File | null): string {
    if (!file) {
      return '';
    }
    const maxBytes = this.options?.maxFileSizeBytes || 50 * 1024 * 1024;
    const allowed = this.options?.allowedExtensions || ['.mp3', '.wav', '.ogg', '.webm', '.m4a', '.aac', '.flac'];
    const ext = `.${file.name.split('.').pop()?.toLowerCase() || ''}`;
    const isAudioMime = file.type.startsWith('audio/');
    if (!allowed.includes(ext) && !isAudioMime) {
      return `File type must be ${allowed.join(', ').replace(/\./g, '').toUpperCase()}.`;
    }
    if (file.size > maxBytes) {
      return `Audio file must be ${this.maxSizeLabel()} or smaller.`;
    }
    return '';
  }
}
