import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  AcademicYearResponse,
  BoardResponse,
  CurriculumMappingResponse,
  OverrideType,
  SchoolConfigResponse,
  SchoolListItemResponse,
  StudentOverrideResponse,
} from '../models/elearning.models';
import { ElearningApiService } from '../services/elearning-api.service';

@Component({
  selector: 'app-admin-schools-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './admin-schools-panel.html',
  styleUrl: './admin-schools-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSchoolsPanelComponent implements OnInit {
  private readonly api = inject(ElearningApiService);

  readonly schools = signal<SchoolListItemResponse[]>([]);
  readonly schoolSearch = signal('');
  readonly selectedConfig = signal<SchoolConfigResponse | null>(null);
  readonly boards = signal<BoardResponse[]>([]);
  readonly years = signal<AcademicYearResponse[]>([]);
  readonly allMappings = signal<CurriculumMappingResponse[]>([]);
  readonly overrides = signal<StudentOverrideResponse[]>([]);

  readonly configForm = signal({
    boardId: null as number | null,
    academicYearId: null as number | null,
    enabledPathwayCodes: [] as string[],
    isActive: true,
  });

  readonly overrideFilterSchoolId = signal<number | null>(null);
  readonly overrideFilterStudentId = signal<number | null>(null);
  readonly overrideForm = signal<{
    studentUserId: number | null;
    mappingId: number | null;
    overrideType: OverrideType;
    reason: string;
    expiresAt: string;
  }>({
    studentUserId: null,
    mappingId: null,
    overrideType: 'GRANT_EXTRA_PATHWAY',
    reason: '',
    expiresAt: '',
  });

  readonly saving = signal(false);
  readonly feedback = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  ngOnInit(): void {
    this.loadReferenceData();
    this.loadSchools();
    this.loadOverrides();
  }

  loadReferenceData(): void {
    this.api.listBoards().subscribe({ next: r => this.boards.set(r.data ?? []) });
    this.api.listAcademicYears().subscribe({ next: r => this.years.set(r.data ?? []) });
    this.api.listMappings({ activeOnly: true, page: 0, size: 100 }).subscribe({
      next: r => this.allMappings.set(r.data?.items ?? []),
    });
  }

  loadSchools(): void {
    this.api.listSchools(this.schoolSearch().trim() || undefined, 0, 50).subscribe({
      next: r => this.schools.set(r.data?.items ?? []),
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  selectSchool(schoolId: number): void {
    this.feedback.set(null);
    this.api.getSchoolConfig(schoolId).subscribe({
      next: r => {
        const cfg = r.data;
        this.selectedConfig.set(cfg);
        this.configForm.set({
          boardId: cfg.boardId,
          academicYearId: cfg.academicYearId,
          enabledPathwayCodes: [...(cfg.enabledPathwayCodes ?? [])],
          isActive: cfg.isActive,
        });
        this.overrideFilterSchoolId.set(schoolId);
        this.loadOverrides();
      },
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  togglePathwayCode(code: string): void {
    const current = this.configForm().enabledPathwayCodes;
    const next = current.includes(code) ? current.filter(c => c !== code) : [...current, code];
    this.configForm.update(f => ({ ...f, enabledPathwayCodes: next }));
  }

  saveSchoolConfig(): void {
    const cfg = this.selectedConfig();
    const f = this.configForm();
    if (!cfg || !f.academicYearId) {
      this.feedback.set({ type: 'error', text: 'Academic Year is required.' });
      return;
    }
    this.saving.set(true);
    this.api.configureSchool(cfg.schoolId, {
      boardId: f.boardId ? Number(f.boardId) : null,
      academicYearId: Number(f.academicYearId),
      enabledPathwayCodes: f.enabledPathwayCodes,
      isActive: f.isActive,
    }).subscribe({
      next: r => {
        this.saving.set(false);
        this.selectedConfig.set(r.data);
        this.feedback.set({ type: 'success', text: `Saved E-Learning configuration for ${cfg.schoolName}.` });
        this.loadSchools();
      },
      error: err => {
        this.saving.set(false);
        this.feedback.set({ type: 'error', text: this.api.parseError(err).message });
      },
    });
  }

  loadOverrides(): void {
    this.api.listOverrides({
      schoolId: this.overrideFilterSchoolId() ?? undefined,
      studentUserId: this.overrideFilterStudentId() ?? undefined,
      page: 0,
      size: 50,
    }).subscribe({
      next: r => this.overrides.set(r.data?.items ?? []),
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  createOverride(): void {
    const f = this.overrideForm();
    if (!f.studentUserId || !f.mappingId || !f.reason.trim()) return;
    this.saving.set(true);
    this.api.createOverride({
      studentUserId: Number(f.studentUserId),
      mappingId: Number(f.mappingId),
      overrideType: f.overrideType,
      reason: f.reason.trim(),
      expiresAt: f.expiresAt ? f.expiresAt : null,
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.overrideForm.set({
          studentUserId: null,
          mappingId: null,
          overrideType: 'GRANT_EXTRA_PATHWAY',
          reason: '',
          expiresAt: '',
        });
        this.feedback.set({ type: 'success', text: 'Student academic override created.' });
        this.loadOverrides();
      },
      error: err => {
        this.saving.set(false);
        this.feedback.set({ type: 'error', text: this.api.parseError(err).message });
      },
    });
  }

  toggleOverride(o: StudentOverrideResponse): void {
    this.api.updateOverrideStatus(o.id, !o.isActive).subscribe({
      next: () => {
        this.feedback.set({ type: 'success', text: 'Override status updated.' });
        this.loadOverrides();
      },
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }
}
