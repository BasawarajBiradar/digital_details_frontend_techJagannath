import { Component, inject, computed, signal, HostListener, ViewChild, ElementRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { ApiStudent, CardTap, TodaysUpdateCards } from '../services/api-student';
import { QrModel } from '../qr-model/qr-model';
import { ImageCropModal, CropResult } from '../../../shared/components/image-crop-modal/image-crop-modal';
import { DashboardFooter } from '../../../shared/components/dashboard-footer/dashboard-footer';
import { FeatureIllustrationComponent } from '../../../shared/components/feature-illustration/feature-illustration';
import { ToastService } from '@core/services/toast-service';
import {
  DataTableAction,
  DataTableColumn,
  DataTableComponent,
  DataTableRow,
} from '../../../shared/components/data-table/data-table';

export interface DashboardUpdateItem {
  label: string;
  subtitle?: string;
  value: string | number;
  icon: string;
  iconTone?: string;
  link?: string;
  isStatus?: boolean;
  statusClass?: string;
}

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterLink, QrModel, ImageCropModal, DashboardFooter, FeatureIllustrationComponent],
  templateUrl: './student-dashboard.html',
  styleUrl:    './student-dashboard.scss',
})
export class StudentDashboard implements OnDestroy {

  private readonly apiStudent = inject(ApiStudent);

  readonly hasError    = signal(false);
  readonly showQr      = signal(false);
  readonly showDetails = signal(false);
  readonly showImage   = signal(false);
  readonly selectedImageUrl = signal<string | null>(null);
  readonly qrObjectUrl = signal<string | null>(null);
  readonly qrLoading   = signal(false);
  readonly qrError     = signal(false);
  readonly photoUploading = signal(false);
  readonly photoUploadError = signal(false);
  private readonly toast = inject(ToastService);

  private detailsTriggerElement: HTMLElement | null = null;
  @ViewChild('detailsCloseBtn') detailsCloseBtn?: ElementRef<HTMLButtonElement>;

  // Crop modal state
  readonly showCrop      = signal(false);
  readonly cropFile      = signal<File | null>(null);
  readonly localPhotoUrl = signal<string | null>(null);

  readonly student = toSignal(
    this.apiStudent.getInfoCard().pipe(
      catchError(() => {
        this.hasError.set(true);
        return of(null);
      })
    ),
    { initialValue: null }
  );

  readonly isLoading = computed(() => this.student() === null && !this.hasError());

  readonly classDivision = computed(() => {
    const s = this.student();
    return s ? `${s.classLevel} - ${s.div}` : '';
  });

  readonly todayTaps = toSignal(
    this.apiStudent.getTodayEntries().pipe(
      catchError(() => {
        this.hasError.set(true);
        return of([] as CardTap[]);
      })
    ),
    { initialValue: [] as CardTap[] }
  );

  readonly todaysUpdates = toSignal(
    this.apiStudent.getTodaysUpdateCards().pipe(
      catchError(() => of(null as TodaysUpdateCards | null))
    ),
    { initialValue: null }
  );

  readonly todaysUpdateItems = computed<DashboardUpdateItem[]>(() => {
    const updates = this.todaysUpdates();
    if (!updates) return [];

    const attendanceVal = updates.attendanceStatus ?? '-';
    const isPresent = typeof attendanceVal === 'string' && attendanceVal.toUpperCase().includes('PRESENT');

    return [
      {
        label: 'Attendance',
        subtitle: 'Presence & taps',
        value: attendanceVal,
        icon: 'event_available',
        iconTone: 'icon-tone--blue',
        link: '/student/attendance-details',
        isStatus: true,
        statusClass: isPresent ? 'status--present' : 'status--neutral',
      },
      {
        label: 'Entry time',
        subtitle: 'Campus check-in',
        value: updates.entryTime ?? '-',
        icon: 'schedule',
        iconTone: 'icon-tone--cyan',
      },
      {
        label: 'Photo taps',
        subtitle: 'Captured tap snaps',
        value: updates.tapPhotoCount ?? 0,
        icon: 'photo_camera',
        iconTone: 'icon-tone--purple',
        link: '/student/tap-photos',
      },
      {
        label: 'Homework',
        subtitle: 'Pending assignments',
        value: updates.pendingHomeWorkCount ?? 0,
        icon: 'assignment',
        iconTone: 'icon-tone--orange',
        link: '/student/homework',
      },
      {
        label: 'Notices',
        subtitle: 'School circulars',
        value: updates.noticeCount ?? 0,
        icon: 'campaign',
        iconTone: 'icon-tone--teal',
        link: '/student/notice',
      },
      {
        label: 'Teacher feedback',
        subtitle: 'Faculty remarks',
        value: updates.teacherFeedBack ?? '-',
        icon: 'chat_bubble_outline',
        iconTone: 'icon-tone--amber',
      },
      {
        label: 'Weekly grade',
        subtitle: 'Weekly assessment',
        value: updates.weeklyPerformanceGrade ?? '-',
        icon: 'grade',
        iconTone: 'icon-tone--indigo',
        isStatus: true,
        statusClass: 'status--grade',
      },
      {
        label: 'Percentage',
        subtitle: 'Overall score',
        value: updates.percentage === null ? '-' : `${updates.percentage}%`,
        icon: 'percent',
        iconTone: 'icon-tone--indigo',
      },
      {
        label: 'School Bus',
        subtitle: 'Live GPS route',
        value: 'Live Map',
        icon: 'directions_bus',
        iconTone: 'icon-tone--green',
        link: '/student/bus-tracking',
      },
      {
        label: 'E-Learning',
        subtitle: 'Video lessons & PDFs',
        value: 'Lessons & Videos',
        icon: 'menu_book',
        iconTone: 'icon-tone--violet',
        link: '/student/elearning',
      },
    ];
  });

  // Optimistic preview: local crop wins over server URL
  readonly displayPhotoUrl = computed(
    () => this.localPhotoUrl() ?? this.student()?.photoUrl ?? null
  );

  readonly tapColumns: readonly DataTableColumn[] = [
    { key: 'index', header: '#', sortable: false },
    { key: 'date', header: 'Date', format: (value) => this.formatTapDate(value) },
    { key: 'time', header: 'Time' },
    { key: 'deviceId', header: 'Device ID' },
  ];

  readonly tapAction: DataTableAction = {
    label: 'View',
    icon: 'image',
    disabled: (row) => !(this.displayPhotoUrl() || row['imageUrl']),
  };

  readonly showDetailsButton = signal(true);
  readonly detailsAction = computed<DataTableAction>(() => ({
    label: 'Details',
    link: '/student/attendance-details',
    visible: this.showDetailsButton(),
  }));

  readonly tapPhotosAction: DataTableAction = {
    label: 'Tap photos',
    icon: 'photo_camera',
    link: '/student/tap-photos',
  };

  readonly todayTapRows = computed<readonly DataTableRow[]>(() =>
    this.todayTaps().map((tap, index) => ({ ...tap, index: index + 1 }))
  );

  // ── Details Modal ─────────────────────────────────────────────────────────

  openDetails(trigger?: HTMLElement): void {
    this.detailsTriggerElement = trigger ?? (document.activeElement as HTMLElement | null);
    this.showDetails.set(true);
    this.setBodyScrollLocked(true);
    setTimeout(() => {
      this.detailsCloseBtn?.nativeElement?.focus();
    }, 50);
  }

  closeDetails(): void {
    this.showDetails.set(false);
    this.setBodyScrollLocked(false);
    if (this.detailsTriggerElement) {
      this.detailsTriggerElement.focus();
      this.detailsTriggerElement = null;
    }
  }

  onDetailsBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('details-modal__backdrop')) {
      this.closeDetails();
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showDetails()) {
      this.closeDetails();
    } else if (this.showQr()) {
      this.closeQr();
    } else if (this.showImage()) {
      this.closeImage();
    }
  }

  private setBodyScrollLocked(locked: boolean): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = locked ? 'hidden' : '';
    }
  }

  // ── QR ──────────────────────────────────────────────────────────────────────

  openQr() {
    const prev = this.qrObjectUrl();
    if (prev) URL.revokeObjectURL(prev);

    this.qrObjectUrl.set(null);
    this.qrError.set(false);
    this.qrLoading.set(true);
    this.showQr.set(true);
    this.setBodyScrollLocked(true);

    const uid        = this.student()?.uid;
    const landingUrl = `${window.location.origin}/student/uid/${uid}`;

    this.apiStudent.generateQr(landingUrl).subscribe({
      next:  (blob) => { this.qrObjectUrl.set(URL.createObjectURL(blob)); this.qrLoading.set(false); },
      error: ()     => { this.qrError.set(true); this.qrLoading.set(false); },
    });
  }

  closeQr() {
    this.showQr.set(false);
    this.setBodyScrollLocked(false);
  }

  openImage(url?: string | null) {
    const src = url ?? this.displayPhotoUrl();
    if (!src) return;
    this.selectedImageUrl.set(src);
    this.showImage.set(true);
    this.setBodyScrollLocked(true);
  }

  onTapAction(row: DataTableRow): void {
    this.openImage(typeof row['imageUrl'] === 'string' ? row['imageUrl'] : null);
  }

  private formatTapDate(value: unknown): string {
    if (typeof value !== 'string') return '-';
    const [year, month, day] = value.split('-');
    return year && month && day ? `${day}/${month}/${year}` : value;
  }

  closeImage() {
    this.showImage.set(false);
    this.selectedImageUrl.set(null);
    this.setBodyScrollLocked(false);
  }

  ngOnDestroy(): void {
    this.setBodyScrollLocked(false);
    const prev = this.qrObjectUrl();
    if (prev) URL.revokeObjectURL(prev);
    const prevLocal = this.localPhotoUrl();
    if (prevLocal) URL.revokeObjectURL(prevLocal);
  }

  // ── Photo edit ───────────────────────────────────────────────────────────────

  onPhotoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file  = input.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    this.cropFile.set(file);
    this.showCrop.set(true);
    input.value = '';
  }

  onCropDone(result: CropResult): void {
    this.showCrop.set(false);
    this.cropFile.set(null);

    // Optimistic preview immediately
    const prev = this.localPhotoUrl();
    if (prev) URL.revokeObjectURL(prev);
    this.localPhotoUrl.set(result.objectUrl);

    // Upload to backend
    const form = new FormData();
    form.append('file', result.blob, 'profile.jpg');  // key must be 'file'

    this.photoUploading.set(true);
    this.photoUploadError.set(false);

    this.apiStudent.uploadPhoto(form).subscribe({
      next: () => {
        this.photoUploading.set(false);
        window.location.reload();
      },
      error: () => {
        this.photoUploading.set(false);
        this.photoUploadError.set(true);
        this.toast.error('Failed to upload photo. Please try again.');
      },
    });
  }

  onCropCancelled(): void {
    this.showCrop.set(false);
    this.cropFile.set(null);
  }
}