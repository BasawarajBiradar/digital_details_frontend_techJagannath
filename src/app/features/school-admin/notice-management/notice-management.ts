import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs/operators';
import { catchError, of } from 'rxjs';
import { Router } from '@angular/router';

import {
  ApiSchoolAdmin,
  SchoolNoticePayload,
  SchoolNoticeTableRecord,
} from '../services/api-school-admin';
import { DashboardFooter } from '../../../shared/components/dashboard-footer/dashboard-footer';

@Component({
  selector: 'app-notice-management',
  imports: [ReactiveFormsModule, MatIconModule, DashboardFooter],
  templateUrl: './notice-management.html',
  styleUrl: './notice-management.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoticeManagement {
  private readonly formBuilder = inject(FormBuilder);
  private readonly apiSchoolAdmin = inject(ApiSchoolAdmin);
  private readonly router = inject(Router);

  readonly isSubmitting = signal(false);
  readonly submitError = signal('');
  readonly submitSuccess = signal('');
  readonly attachmentError = signal('');
  readonly attachedFiles = signal<File[]>([]);
  readonly notices = signal<SchoolNoticeTableRecord[]>([]);
  readonly isLoadingNotices = signal(true);
  readonly noticeLoadError = signal('');
  readonly selectedNotice = signal<SchoolNoticeTableRecord | null>(null);

  readonly availableClasses = Array.from({ length: 12 }, (_, i) => String(i + 1));

  readonly noticeForm = this.formBuilder.nonNullable.group({
    noticeTitle: ['', [Validators.required, Validators.minLength(3)]],
    noticeDescription: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
    classLevel: [''],
    isStaff: [false],
  });

  constructor() {
    this.loadNotices();
  }

  goBack(): void {
    this.router.navigate(['/school-admin-dashboard']);
  }

  setAudience(isStaff: boolean): void {
    this.noticeForm.controls.isStaff.setValue(isStaff);
  }

  onNoticeFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const selectedFiles = Array.from(input.files ?? []);
    input.value = '';

    if (!selectedFiles.length) {
      return;
    }

    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    const MAX_FILES = 5;

    const currentFiles = this.attachedFiles();
    if (currentFiles.length + selectedFiles.length > MAX_FILES) {
      this.attachmentError.set(`You can attach up to ${MAX_FILES} files in total.`);
      return;
    }

    const oversizedFile = selectedFiles.find(f => f.size > MAX_FILE_SIZE);
    if (oversizedFile) {
      this.attachmentError.set(`File "${oversizedFile.name}" exceeds the 10MB limit.`);
      return;
    }

    const validFiles = selectedFiles.filter(file => file.size > 0);
    this.attachmentError.set('');
    this.attachedFiles.update(files => [...files, ...validFiles]);
  }

  removeAttachment(index: number): void {
    this.attachedFiles.update(files => files.filter((_, fileIndex) => fileIndex !== index));
    this.attachmentError.set('');
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  openDetails(notice: SchoolNoticeTableRecord): void {
    this.selectedNotice.set(notice);
  }

  closeDetails(): void {
    this.selectedNotice.set(null);
  }

  private loadNotices(): void {
    this.isLoadingNotices.set(true);
    this.noticeLoadError.set('');

    this.apiSchoolAdmin
      .getNoticeTable()
      .pipe(
        catchError(() => {
          this.noticeLoadError.set('Unable to load notices right now. Please try again.');
          this.notices.set([]);
          return of(null);
        }),
        finalize(() => this.isLoadingNotices.set(false)),
      )
      .subscribe(response => {
        if (response) {
          this.notices.set(response.data ?? []);
        }
      });
  }

  submitNotice(): void {
    if (this.noticeForm.invalid) {
      this.noticeForm.markAllAsTouched();
      this.submitError.set('Please provide a valid title and detailed description.');
      this.submitSuccess.set('');
      return;
    }

    const payload: SchoolNoticePayload = {
      noticeTitle: this.noticeForm.controls.noticeTitle.value.trim(),
      noticeDescription: this.noticeForm.controls.noticeDescription.value.trim(),
      classLevel: this.noticeForm.controls.classLevel.value ? this.noticeForm.controls.classLevel.value.trim() : null,
      isStaff: this.noticeForm.controls.isStaff.value,
    };

    this.isSubmitting.set(true);
    this.submitError.set('');
    this.submitSuccess.set('');

    this.apiSchoolAdmin
      .createNotice(payload, this.attachedFiles())
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: response => {
          if (response.success && response.data.isCreated) {
            this.submitSuccess.set('Notice broadcasted and published successfully.');
            this.noticeForm.reset({ noticeTitle: '', noticeDescription: '', classLevel: '', isStaff: false });
            this.attachedFiles.set([]);
            this.attachmentError.set('');
            this.loadNotices();
            return;
          }

          this.submitError.set(response.message || 'Unable to publish the notice.');
        },
        error: () => {
          this.submitError.set('Unable to publish notice right now. Please verify server connectivity.');
        },
      });
  }
}
