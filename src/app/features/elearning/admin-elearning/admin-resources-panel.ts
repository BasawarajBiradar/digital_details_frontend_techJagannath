import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {
  AcademicYearResponse,
  AdminResourceFileSummary,
  AdminResourceResponse,
  BoardResponse,
  CategoryResponse,
  ChapterResponse,
  ClassLevelResponse,
  CurriculumMappingResponse,
  LearningOptionResponse,
  MappingSubjectResponse,
  ProcessingJobStatusResponse,
  SignedMediaUrlResponse,
  TopicResponse,
  UploadInitResponse,
} from '../models/elearning.models';
import { ElearningApiService } from '../services/elearning-api.service';

export type ContentSubMode = 'upload' | 'manage';

export interface ContentTypeRule {
  code: 'ANIMATION' | 'NOTES' | 'SOLUTIONS' | 'WORKSHEET' | 'PPT';
  label: string;
  subtitle: string;
  icon: string;
  maxBytes: number;
  secondaryMaxBytes?: number;
  formatHelp: string;
  accept: string;
  profiles: { value: string; label: string }[];
}

const CONTENT_TYPE_RULES: ContentTypeRule[] = [
  {
    code: 'ANIMATION',
    label: 'Animation',
    subtitle: 'Video lesson (max 300 MB)',
    icon: 'play_circle',
    maxBytes: 300 * 1024 * 1024,
    formatHelp: 'Supported: MP4, WebM, MOV · Max 300 MB (Animation) / 500 MB (General Video). Originals preserved cleanly in private S3.',
    accept: 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov',
    profiles: [
      { value: 'ANIMATION_480P', label: 'Animation 480p (Recommended Default)' },
      { value: 'ANIMATION_720P', label: 'Animation 720p (Dense STEM / Equations)' },
      { value: 'VIDEO_480P', label: 'General Video 480p (up to 500 MB)' },
      { value: 'VIDEO_720P', label: 'General Video 720p HD (up to 500 MB)' },
    ],
  },
  {
    code: 'NOTES',
    label: 'Notes',
    subtitle: 'PDF / document (max 50 MB PDF · 15 MB Img)',
    icon: 'menu_book',
    maxBytes: 50 * 1024 * 1024,
    secondaryMaxBytes: 15 * 1024 * 1024,
    formatHelp: 'Supported: PDF (max 50 MB) or PNG/JPG/WebP diagrams (max 15 MB).',
    accept: '.pdf,application/pdf,image/png,image/jpeg,image/webp',
    profiles: [
      { value: 'AUTO', label: 'Automatic Default (PDF 150 DPI / Image WebP)' },
      { value: 'PDF_150DPI', label: 'PDF 150 DPI (Standard Text)' },
      { value: 'PDF_200DPI', label: 'PDF 200 DPI (Dense Equations / Diagrams)' },
      { value: 'IMAGE_WEBP_1600', label: 'Image WebP 1600px' },
      { value: 'IMAGE_LOSSLESS_1600', label: 'Image Lossless PNG 1600px' },
    ],
  },
  {
    code: 'SOLUTIONS',
    label: 'Solutions',
    subtitle: 'Worked answers (max 50 MB PDF · 15 MB Img)',
    icon: 'fact_check',
    maxBytes: 50 * 1024 * 1024,
    secondaryMaxBytes: 15 * 1024 * 1024,
    formatHelp: 'Supported: PDF (max 50 MB) or PNG/JPG/WebP scans (max 15 MB).',
    accept: '.pdf,application/pdf,image/png,image/jpeg,image/webp',
    profiles: [
      { value: 'AUTO', label: 'Automatic Default (PDF 150 DPI / Image WebP)' },
      { value: 'PDF_150DPI', label: 'PDF 150 DPI' },
      { value: 'PDF_200DPI', label: 'PDF 200 DPI (High Clarity)' },
    ],
  },
  {
    code: 'WORKSHEET',
    label: 'Worksheet',
    subtitle: 'Printable practice (max 50 MB PDF · 15 MB Img)',
    icon: 'assignment',
    maxBytes: 50 * 1024 * 1024,
    secondaryMaxBytes: 15 * 1024 * 1024,
    formatHelp: 'Supported: PDF (max 50 MB) or PNG/JPG/WebP (max 15 MB).',
    accept: '.pdf,application/pdf,image/png,image/jpeg,image/webp',
    profiles: [
      { value: 'AUTO', label: 'Automatic Default' },
      { value: 'PDF_150DPI', label: 'PDF 150 DPI' },
      { value: 'PDF_200DPI', label: 'PDF 200 DPI' },
    ],
  },
  {
    code: 'PPT',
    label: 'PPT',
    subtitle: 'Presentation (max 100 MB PPT/PPTX)',
    icon: 'slideshow',
    maxBytes: 100 * 1024 * 1024,
    formatHelp: 'Supported: PPT, PPTX · Max 100 MB. Original presentation is preserved and converted to PDF preview automatically.',
    accept: '.ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation',
    profiles: [
      { value: 'PPTX_PDF_PREVIEW', label: 'PPTX PDF Preview + Original Preserved (Default)' },
    ],
  },
];

@Component({
  selector: 'app-admin-resources-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './admin-resources-panel.html',
  styleUrl: './admin-resources-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminResourcesPanelComponent implements OnInit, OnDestroy {
  private readonly api = inject(ElearningApiService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly initialMode = input<ContentSubMode>('upload');
  readonly contentTypeRules = CONTENT_TYPE_RULES;

  readonly subMode = signal<ContentSubMode>('upload');
  readonly uploadStep = signal<1 | 2 | 3>(1);

  // Loading & Error flags for Step 1 Dropdowns
  readonly loadingCurriculum = signal(false);
  readonly loadingSubjects = signal(false);
  readonly loadingChapters = signal(false);
  readonly loadingTopics = signal(false);
  readonly step1Error = signal<string | null>(null);

  // Master Records loaded from APIs
  readonly academicYears = signal<AcademicYearResponse[]>([]);
  readonly categories = signal<CategoryResponse[]>([]);
  readonly boards = signal<BoardResponse[]>([]);
  readonly classLevels = signal<ClassLevelResponse[]>([]);
  readonly mappings = signal<CurriculumMappingResponse[]>([]);
  readonly mappingSubjects = signal<MappingSubjectResponse[]>([]);
  readonly chapters = signal<ChapterResponse[]>([]);
  readonly topics = signal<TopicResponse[]>([]);
  readonly allOptions = signal<LearningOptionResponse[]>([]);

  // Step 1 Selected Values (Strict hierarchy — no fake "All ..." values)
  readonly selectedYearId = signal<number | null>(null);
  readonly selectedCategoryId = signal<number | null>(null);
  readonly selectedBoardId = signal<number | null>(null);
  readonly selectedClassLevelId = signal<number | null>(null);
  readonly selectedMappingId = signal<number | null>(null);
  readonly selectedMappingSubjectId = signal<number | null>(null);
  readonly selectedChapterId = signal<number | null>(null);
  readonly selectedTopicId = signal<number | null>(null);
  readonly selectedOptionId = signal<number | null>(null);

  // Dependent Dropdown Options derived strictly from real active CurriculumMappings
  readonly availableYears = computed<AcademicYearResponse[]>(() => {
    const activeIds = new Set(this.mappings().map(m => m.academicYearId));
    return this.academicYears().filter(y => y.isActive && (activeIds.size === 0 || activeIds.has(y.id)));
  });

  readonly availableCategories = computed<CategoryResponse[]>(() => {
    const yearId = this.selectedYearId();
    if (!yearId) return [];
    const catIds = new Set(this.mappings().filter(m => m.academicYearId === yearId).map(m => m.categoryId));
    return this.categories()
      .filter(c => c.isActive && catIds.has(c.id))
      .sort((a, b) => a.displayOrder - b.displayOrder);
  });

  readonly mappingsForYearAndCategory = computed<CurriculumMappingResponse[]>(() => {
    const yId = this.selectedYearId();
    const cId = this.selectedCategoryId();
    if (!yId || !cId) return [];
    return this.mappings().filter(m => m.academicYearId === yId && m.categoryId === cId);
  });

  readonly availableBoards = computed<BoardResponse[]>(() => {
    const boardIds = new Set(
      this.mappingsForYearAndCategory()
        .map(m => m.boardId)
        .filter((id): id is number => id != null)
    );
    return this.boards().filter(b => b.isActive && boardIds.has(b.id));
  });

  readonly boardApplicable = computed<boolean>(() => {
    if (!this.selectedCategoryId()) return false;
    return this.availableBoards().length > 0;
  });

  readonly availableClasses = computed<ClassLevelResponse[]>(() => {
    const yId = this.selectedYearId();
    const cId = this.selectedCategoryId();
    const bId = this.selectedBoardId();
    if (!yId || !cId) return [];
    if (this.boardApplicable() && !bId) return [];

    const classIds = new Set(
      this.mappingsForYearAndCategory()
        .filter(m => (this.boardApplicable() ? m.boardId === bId : m.boardId == null))
        .map(m => m.classLevelId)
    );
    return this.classLevels()
      .filter(cl => cl.isActive && classIds.has(cl.id))
      .sort((a, b) => a.gradeOrder - b.gradeOrder);
  });

  readonly matchingPathways = computed<CurriculumMappingResponse[]>(() => {
    const yId = this.selectedYearId();
    const cId = this.selectedCategoryId();
    const clId = this.selectedClassLevelId();
    if (!yId || !cId || !clId) return [];
    if (this.boardApplicable() && !this.selectedBoardId()) return [];
    return this.mappingsForYearAndCategory().filter(
      m => m.classLevelId === clId && (this.boardApplicable() ? m.boardId === this.selectedBoardId() : m.boardId == null)
    );
  });

  readonly showConditionalProgrammeSelector = computed(() => this.matchingPathways().length > 1);

  readonly activeSubjects = computed(() => this.mappingSubjects().filter(s => s.isActive));
  readonly activeChapters = computed(() => this.chapters().filter(c => c.isActive));
  readonly activeTopics = computed(() => this.topics().filter(t => t.isActive));

  readonly selectedMapping = computed(() => this.mappings().find(m => m.id === this.selectedMappingId()) ?? null);
  readonly selectedSubject = computed(() => this.mappingSubjects().find(s => s.id === this.selectedMappingSubjectId()) ?? null);
  readonly selectedChapter = computed(() => this.chapters().find(c => c.id === this.selectedChapterId()) ?? null);
  readonly selectedTopic = computed(() => this.topics().find(t => t.id === this.selectedTopicId()) ?? null);

  readonly subjectEnabledOptions = computed<LearningOptionResponse[]>(() => {
    const subj = this.selectedSubject();
    if (subj && subj.enabledOptions.length > 0) {
      return subj.enabledOptions.filter(o => o.isActive);
    }
    return this.allOptions().filter(o => o.isActive);
  });

  readonly selectedOption = computed(
    () => this.subjectEnabledOptions().find(o => o.id === this.selectedOptionId()) ?? null
  );

  readonly selectedContentRule = computed<ContentTypeRule | null>(() => {
    const opt = this.selectedOption();
    if (!opt) return null;
    return CONTENT_TYPE_RULES.find(r => r.code === opt.code.toUpperCase()) ?? null;
  });

  readonly step1Valid = computed(() =>
    Boolean(this.selectedMappingId() && this.selectedMappingSubjectId() && this.selectedChapterId())
  );

  // Step 2 Form & S3 Direct Upload Pipeline
  readonly targetResourceId = signal<number | null>(null);
  readonly title = signal('');
  readonly description = signal('');
  readonly requestedProfile = signal('AUTO');
  readonly denseEducationalContent = signal(false);
  readonly selectedFile = signal<File | null>(null);
  readonly detectedDurationLabel = signal<string | null>(null);

  readonly uploadPhase = signal<'IDLE' | 'INITIATING' | 'WARNING_CONFIRM' | 'UPLOADING' | 'COMPLETING' | 'POLLING' | 'DONE' | 'ERROR'>('IDLE');
  readonly uploadPercent = signal(0);
  readonly failedStage = signal<'INIT' | 'STORAGE_PUT' | 'COMPLETE' | 'PROCESSING' | null>(null);
  readonly s3PutSucceeded = signal(false);
  readonly initInfo = signal<UploadInitResponse | null>(null);
  readonly activeJobStatus = signal<ProcessingJobStatusResponse | null>(null);
  readonly currentAdminResource = signal<AdminResourceResponse | null>(null);
  readonly pipelineError = signal<string | null>(null);

  // Manage Content Inventory State
  readonly resources = signal<AdminResourceResponse[]>([]);
  readonly manageMappingFilter = signal<number | null>(null);
  readonly manageStatusFilter = signal('');
  readonly manageSearch = signal('');
  readonly manageSortBy = signal<'id_desc' | 'title_asc' | 'updated_desc'>('id_desc');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  readonly totalElements = signal(0);
  readonly totalPages = signal(1);

  readonly displayedResources = computed(() => {
    const q = this.manageSearch().trim().toLowerCase();
    let list = [...this.resources()];
    if (q) {
      list = list.filter(r =>
        r.title.toLowerCase().includes(q) ||
        (r.topicTitle || '').toLowerCase().includes(q) ||
        r.learningOptionName.toLowerCase().includes(q)
      );
    }
    if (this.manageSortBy() === 'title_asc') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (this.manageSortBy() === 'updated_desc') {
      list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    } else {
      list.sort((a, b) => b.id - a.id);
    }
    return list;
  });

  readonly previewModal = signal<{ resource: AdminResourceResponse; media: SignedMediaUrlResponse; safeUrl: SafeResourceUrl | null } | null>(null);
  readonly feedback = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  private uploadAbortController: AbortController | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.subMode.set(this.initialMode());
    this.loadInitialCurriculumLookups();
    this.loadResources();
  }

  loadInitialCurriculumLookups(): void {
    this.loadingCurriculum.set(true);
    this.step1Error.set(null);

    this.api.listAcademicYears().subscribe({
      next: r => {
        const yrs = r.data ?? [];
        this.academicYears.set(yrs);
        if (!this.selectedYearId()) {
          const active = yrs.filter(y => y.isActive);
          const current = active.find(y => y.isCurrent) ?? (active.length === 1 ? active[0] : null);
          if (current) {
            this.selectedYearId.set(current.id);
          }
        }
      },
      error: err => this.step1Error.set(this.api.parseError(err, 'Failed to load academic years.').message),
    });
    this.api.listCategories().subscribe({
      next: r => this.categories.set(r.data ?? []),
      error: err => this.step1Error.set(this.api.parseError(err, 'Failed to load categories.').message),
    });
    this.api.listBoards().subscribe({
      next: r => this.boards.set(r.data ?? []),
      error: err => this.step1Error.set(this.api.parseError(err, 'Failed to load boards.').message),
    });
    this.api.listClassLevels().subscribe({
      next: r => this.classLevels.set(r.data ?? []),
      error: err => this.step1Error.set(this.api.parseError(err, 'Failed to load class levels.').message),
    });
    this.api.listLearningOptions().subscribe({
      next: r => this.allOptions.set(r.data ?? []),
    });
    this.api.listMappings({ activeOnly: true, page: 0, size: 100 }).subscribe({
      next: r => {
        this.mappings.set(r.data?.items ?? []);
        this.loadingCurriculum.set(false);
      },
      error: err => {
        this.loadingCurriculum.set(false);
        this.step1Error.set(this.api.parseError(err, 'Failed to load curriculum mappings.').message);
      },
    });
  }

  // ─── Dependent Selection Handlers (Strict Reset Cascade) ───────────────────

  onYearChange(yearId: number | null): void {
    this.selectedYearId.set(yearId);
    this.selectedCategoryId.set(null);
    this.selectedBoardId.set(null);
    this.selectedClassLevelId.set(null);
    this.resetDownstreamFromMapping();
  }

  onCategoryChange(categoryId: number | null): void {
    this.selectedCategoryId.set(categoryId);
    this.selectedBoardId.set(null);
    this.selectedClassLevelId.set(null);
    this.resetDownstreamFromMapping();
  }

  onBoardChange(boardId: number | null): void {
    this.selectedBoardId.set(boardId);
    this.selectedClassLevelId.set(null);
    this.resetDownstreamFromMapping();
  }

  onClassChange(classLevelId: number | null): void {
    this.selectedClassLevelId.set(classLevelId);
    this.resetDownstreamFromMapping();
    const candidates = this.matchingPathways();
    if (candidates.length === 1) {
      this.onMappingResolved(candidates[0].id);
    }
  }

  onConditionalProgrammeChange(mappingId: number | null): void {
    this.resetDownstreamFromMapping();
    if (mappingId) {
      this.onMappingResolved(mappingId);
    }
  }

  private resetDownstreamFromMapping(): void {
    this.selectedMappingId.set(null);
    this.selectedMappingSubjectId.set(null);
    this.selectedChapterId.set(null);
    this.selectedTopicId.set(null);
    this.selectedOptionId.set(null);
    this.mappingSubjects.set([]);
    this.chapters.set([]);
    this.topics.set([]);
    this.step1Error.set(null);
  }

  private onMappingResolved(mappingId: number): void {
    this.selectedMappingId.set(mappingId);
    this.loadingSubjects.set(true);
    this.step1Error.set(null);
    this.api.listMappingSubjects(mappingId).subscribe({
      next: r => {
        this.mappingSubjects.set(r.data ?? []);
        this.loadingSubjects.set(false);
      },
      error: err => {
        this.loadingSubjects.set(false);
        this.step1Error.set(this.api.parseError(err, 'Failed to load subjects for selected curriculum.').message);
      },
    });
  }

  onSubjectChange(mappingSubjectId: number | null): void {
    this.selectedMappingSubjectId.set(mappingSubjectId);
    this.selectedChapterId.set(null);
    this.selectedTopicId.set(null);
    this.selectedOptionId.set(null);
    this.chapters.set([]);
    this.topics.set([]);
    this.step1Error.set(null);

    const mappingId = this.selectedMappingId();
    if (mappingId && mappingSubjectId) {
      this.loadingChapters.set(true);
      this.api.listChapters({ mappingId, mappingSubjectId, page: 0, size: 100 }).subscribe({
        next: r => {
          this.chapters.set(r.data?.items ?? []);
          this.loadingChapters.set(false);
        },
        error: err => {
          this.loadingChapters.set(false);
          this.step1Error.set(this.api.parseError(err, 'Failed to load chapters for subject.').message);
        },
      });
    }
  }

  onChapterChange(chapterId: number | null): void {
    this.selectedChapterId.set(chapterId);
    this.selectedTopicId.set(null);
    this.topics.set([]);
    this.step1Error.set(null);

    if (chapterId) {
      this.loadingTopics.set(true);
      this.api.listTopics({ chapterId, page: 0, size: 100 }).subscribe({
        next: r => {
          this.topics.set(r.data?.items ?? []);
          this.loadingTopics.set(false);
        },
        error: err => {
          this.loadingTopics.set(false);
          this.step1Error.set(this.api.parseError(err, 'Failed to load topics for chapter.').message);
        },
      });
    }
  }

  // ─── Step 2 Content Type & File Selection ──────────────────────────────────

  isOptionEnabled(code: string): boolean {
    return this.subjectEnabledOptions().some(o => o.code.toUpperCase() === code.toUpperCase());
  }

  selectContentTypeCard(rule: ContentTypeRule): void {
    const opt = this.subjectEnabledOptions().find(o => o.code.toUpperCase() === rule.code);
    if (!opt) return;
    this.selectedOptionId.set(opt.id);
    this.requestedProfile.set(rule.profiles[0]?.value ?? 'AUTO');
    this.denseEducationalContent.set(false);
    this.selectedFile.set(null);
    this.detectedDurationLabel.set(null);
    this.pipelineError.set(null);
    this.uploadPhase.set('IDLE');
  }

  onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0] ?? null;
    this.selectedFile.set(file);
    this.detectedDurationLabel.set(null);
    this.pipelineError.set(null);
    if (!file) return;

    if (!this.title().trim()) {
      this.title.set(file.name.replace(/\.[^.]+$/, ''));
    }
    const validationErr = this.validateSelectedFile(file);
    if (validationErr) {
      this.pipelineError.set(validationErr);
      return;
    }
    if (this.selectedContentRule()?.code === 'ANIMATION') {
      this.detectVideoDuration(file);
    }
  }

  private detectVideoDuration(file: File): void {
    if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
      return;
    }
    const video = document.createElement('video');
    video.preload = 'metadata';
    const objectUrl = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      const secs = Math.round(video.duration || 0);
      URL.revokeObjectURL(objectUrl);
      if (secs > 0) {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        this.detectedDurationLabel.set(`${m}m ${String(s).padStart(2, '0')}s`);
      }
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
    };
    video.src = objectUrl;
  }

  private validateSelectedFile(file: File): string | null {
    const rule = this.selectedContentRule();
    if (!rule) return 'Select a content type card first.';

    const mime = this.resolveMimeType(file).toLowerCase();
    const isImage = mime.startsWith('image/');
    const isVideo = mime.startsWith('video/');

    if (rule.code === 'ANIMATION') {
      if (!isVideo) {
        return 'Animation content requires a video file (MP4, WebM, or MOV).';
      }
      const isGeneralVideo = this.requestedProfile().startsWith('VIDEO_');
      const limit = isGeneralVideo ? 500 * 1024 * 1024 : rule.maxBytes;
      if (file.size > limit) {
        return `File size (${this.formatBytes(file.size)}) exceeds the ${this.formatBytes(limit)} limit.`;
      }
      return null;
    }

    if (rule.code === 'PPT') {
      const lowerName = file.name.toLowerCase();
      if (!lowerName.endsWith('.ppt') && !lowerName.endsWith('.pptx') && !mime.includes('powerpoint') && !mime.includes('presentation')) {
        return 'Please select a valid PPT or PPTX presentation file.';
      }
      if (file.size > rule.maxBytes) {
        return `PPT/PPTX size (${this.formatBytes(file.size)}) exceeds the 100 MB limit.`;
      }
      return null;
    }

    // Notes, Solutions, Worksheet -> PDF (50 MB) or Image (15 MB)
    if (isImage) {
      const imgLimit = rule.secondaryMaxBytes ?? 15 * 1024 * 1024;
      if (file.size > imgLimit) {
        return `Image size (${this.formatBytes(file.size)}) exceeds the 15 MB limit.`;
      }
      return null;
    }
    if (mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      if (file.size > rule.maxBytes) {
        return `PDF size (${this.formatBytes(file.size)}) exceeds the 50 MB limit.`;
      }
      return null;
    }
    return `Unsupported file format for ${rule.label}. Upload a PDF (max 50 MB) or PNG/JPG/WebP image (max 15 MB).`;
  }

  startUploadFlow(overrideProfile?: string): void {
    const mappingId = this.selectedMappingId();
    const chapterId = this.selectedChapterId();
    const learningOptionId = this.selectedOptionId();
    const file = this.selectedFile();

    if (!mappingId || !chapterId || !learningOptionId || !this.title().trim() || !file) {
      this.pipelineError.set('Complete Curriculum selection, Content Type, Title, and File before uploading.');
      return;
    }

    const validationErr = this.validateSelectedFile(file);
    if (validationErr) {
      this.pipelineError.set(validationErr);
      return;
    }

    const mimeType = this.resolveMimeType(file);
    const profileToRequest = overrideProfile ?? (this.requestedProfile() === 'AUTO' ? undefined : this.requestedProfile());

    this.pipelineError.set(null);
    this.failedStage.set(null);
    this.s3PutSucceeded.set(false);
    this.uploadPhase.set('INITIATING');

    this.api.initiateUpload({
      resourceId: this.targetResourceId(),
      mappingId,
      chapterId,
      topicId: this.selectedTopicId(),
      learningOptionId,
      title: this.title().trim(),
      description: this.description().trim() || null,
      originalFilename: file.name,
      mimeType,
      fileSizeBytes: file.size,
      requestedProfile: profileToRequest ?? null,
      denseEducationalContent: this.denseEducationalContent(),
    }).subscribe({
      next: res => {
        const init = res.data;
        this.initInfo.set(init);
        // Preserve resourceId across retries so interrupted uploads don't duplicate resources.
        this.targetResourceId.set(init.resourceId);
        if (init.readabilityWarning && !overrideProfile) {
          this.uploadPhase.set('WARNING_CONFIRM');
          return;
        }
        this.performDirectS3Upload(init, file, mimeType);
      },
      error: err => {
        this.uploadPhase.set('ERROR');
        this.failedStage.set('INIT');
        this.pipelineError.set(`Upload initialization failed: ${this.api.parseError(err, 'Could not reserve storage upload URL.').message}`);
      },
    });
  }

  confirmWarningAndUpload(): void {
    const init = this.initInfo();
    const file = this.selectedFile();
    if (!init || !file) return;
    this.performDirectS3Upload(init, file, this.resolveMimeType(file));
  }

  upgradeTo720pAndReinit(): void {
    const init = this.initInfo();
    const current = init?.selectedProfile ?? 'VIDEO_480P';
    const upgraded = current.includes('ANIMATION') ? 'ANIMATION_720P' : 'VIDEO_720P';
    this.requestedProfile.set(upgraded);
    this.startUploadFlow(upgraded);
  }

  retryFailedStage(): void {
    if (this.failedStage() === 'COMPLETE' && this.s3PutSucceeded() && this.initInfo() && this.selectedFile()) {
      this.submitUploadCompletion(this.initInfo()!, this.selectedFile()!);
      return;
    }
    this.startUploadFlow();
  }

  private performDirectS3Upload(init: UploadInitResponse, file: File, mimeType: string): void {
    this.uploadPhase.set('UPLOADING');
    this.failedStage.set(null);
    this.s3PutSucceeded.set(false);
    this.uploadPercent.set(0);
    this.uploadAbortController = new AbortController();

    this.api.uploadFileToPresignedUrl(
      init.uploadUrl,
      file,
      mimeType,
      percent => this.uploadPercent.set(percent),
      this.uploadAbortController.signal
    ).then(() => {
      this.s3PutSucceeded.set(true);
      this.submitUploadCompletion(init, file);
    }).catch(err => {
      this.uploadPhase.set('ERROR');
      this.failedStage.set('STORAGE_PUT');
      this.pipelineError.set(`Direct storage upload failed: ${err?.message || 'Transfer interrupted before completion.'}`);
    });
  }

  private submitUploadCompletion(init: UploadInitResponse, file: File): void {
    this.uploadPhase.set('COMPLETING');
    this.failedStage.set(null);
    this.pipelineError.set(null);
    this.api.completeUpload(init.resourceFileId, file.size).subscribe({
      next: jobRes => {
        this.activeJobStatus.set(jobRes.data);
        this.uploadPhase.set('POLLING');
        this.uploadStep.set(3);
        this.startPollingFile(init.resourceFileId);
        this.loadResources();
        this.refreshActiveResourceRecord(init.resourceId);
      },
      error: err => {
        this.uploadPhase.set('ERROR');
        this.failedStage.set('COMPLETE');
        this.pipelineError.set(`Upload verification failed: ${this.api.parseError(err, 'Could not queue processing job.').message}`);
      },
    });
  }

  cancelUpload(): void {
    this.uploadAbortController?.abort();
  }

  // ─── Manage Content Table Actions ──────────────────────────────────────────

  loadResources(): void {
    this.api.listAdminResources({
      mappingId: this.manageMappingFilter() ?? undefined,
      status: this.manageStatusFilter() || undefined,
      page: this.pageIndex(),
      size: this.pageSize(),
    }).subscribe({
      next: r => {
        const page = r.data;
        this.resources.set(page?.items ?? []);
        this.totalElements.set(page?.totalElements ?? 0);
        this.totalPages.set(Math.max(1, page?.totalPages ?? 1));
      },
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  changePage(delta: number): void {
    const next = Math.max(0, Math.min(this.totalPages() - 1, this.pageIndex() + delta));
    if (next !== this.pageIndex()) {
      this.pageIndex.set(next);
      this.loadResources();
    }
  }

  retryFile(fileId: number): void {
    this.api.retryProcessing(fileId).subscribe({
      next: res => {
        this.activeJobStatus.set(res.data);
        this.uploadPhase.set('POLLING');
        this.startPollingFile(fileId);
        this.loadResources();
      },
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  previewFile(resource: AdminResourceResponse, file: AdminResourceFileSummary): void {
    const assetType = file.hasPreviewAsset ? 'PREVIEW' : 'AUTO';
    this.api.getAdminPreviewUrl(file.id, assetType).subscribe({
      next: res => {
        const media = res.data;
        const safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(media.deliveryUrl);
        this.previewModal.set({ resource, media, safeUrl });
      },
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err, 'Preview unavailable.').message }),
    });
  }

  togglePublish(resource: AdminResourceResponse, desiredPublished?: boolean): void {
    const published = desiredPublished ?? resource.status !== 'PUBLISHED';
    const targetFileId = published
      ? (resource.files[0]?.id ?? resource.activeFileId ?? undefined)
      : (resource.activeFileId ?? undefined);
    this.api.publishResource(resource.id, published, targetFileId).subscribe({
      next: updated => {
        this.currentAdminResource.set(updated.data);
        this.feedback.set({ type: 'success', text: published ? `Published "${resource.title}".` : `Saved "${resource.title}" as draft.` });
        this.loadResources();
      },
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  prepareNewVersion(resource: AdminResourceResponse): void {
    const mapping = this.mappings().find(m => m.id === resource.mappingId);
    this.subMode.set('upload');
    this.uploadStep.set(2);
    this.targetResourceId.set(resource.id);
    if (mapping) {
      this.selectedYearId.set(mapping.academicYearId);
      this.selectedCategoryId.set(mapping.categoryId);
      this.selectedBoardId.set(mapping.boardId);
      this.selectedClassLevelId.set(mapping.classLevelId);
      this.onMappingResolved(mapping.id);
    }
    this.selectedChapterId.set(resource.chapterId);
    this.selectedTopicId.set(resource.topicId);
    this.title.set(resource.title);
    this.description.set(resource.description ?? '');
    this.feedback.set({ type: 'success', text: `Ready to upload a new version for "${resource.title}".` });
  }

  mappingLabel(mappingId: number): string {
    const m = this.mappings().find(x => x.id === mappingId);
    return m ? `${m.pathwayName}` : `Pathway #${mappingId}`;
  }

  private refreshActiveResourceRecord(resourceId: number): void {
    this.api.getAdminResource(resourceId).subscribe({
      next: r => this.currentAdminResource.set(r.data),
      error: () => {},
    });
  }

  private startPollingFile(fileId: number): void {
    this.stopPolling();
    this.pollTimer = setInterval(() => {
      this.api.getProcessingStatus(fileId).subscribe({
        next: res => {
          const st = res.data;
          this.activeJobStatus.set(st);
          const proc = st.fileProcessingStatus;
          if (proc === 'COMPLETED') {
            this.stopPolling();
            this.uploadPhase.set('DONE');
            this.loadResources();
            if (st.resourceId) {
              this.refreshActiveResourceRecord(st.resourceId);
            }
          } else if (proc.startsWith('FAILED') || proc === 'RETRY_EXHAUSTED') {
            this.stopPolling();
            this.uploadPhase.set('ERROR');
            this.pipelineError.set(st.sanitizedErrorMessage || `Processing failed (${proc}).`);
            this.loadResources();
          }
        },
        error: () => this.stopPolling(),
      });
    }, 2500);
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private resolveMimeType(file: File): string {
    if (file.type) return file.type;
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.mp4')) return 'video/mp4';
    if (lower.endsWith('.webm')) return 'video/webm';
    if (lower.endsWith('.mov')) return 'video/quicktime';
    if (lower.endsWith('.pdf')) return 'application/pdf';
    if (lower.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    if (lower.endsWith('.ppt')) return 'application/vnd.ms-powerpoint';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.webp')) return 'image/webp';
    return 'application/octet-stream';
  }

  formatBytes(bytes: number | null | undefined): string {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  ngOnDestroy(): void {
    this.stopPolling();
    this.uploadAbortController?.abort();
  }
}
