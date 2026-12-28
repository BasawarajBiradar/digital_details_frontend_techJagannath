import { ChangeDetectionStrategy, Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  AcademicYearResponse,
  BoardResponse,
  CategoryResponse,
  ChapterResponse,
  ClassLevelResponse,
  CurriculumMappingResponse,
  LearningOptionResponse,
  MappingSubjectResponse,
  ProgrammeResponse,
  SubjectMasterResponse,
  TopicResponse,
} from '../models/elearning.models';
import { ElearningApiService } from '../services/elearning-api.service';

export type CurriculumSection =
  | 'mappings'
  | 'chapters'
  | 'categories'
  | 'boards'
  | 'years'
  | 'classes'
  | 'programmes'
  | 'options'
  | 'subjects';

@Component({
  selector: 'app-admin-curriculum-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './admin-curriculum-panel.html',
  styleUrl: './admin-curriculum-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCurriculumPanelComponent implements OnInit {
  private readonly api = inject(ElearningApiService);

  readonly mastersChanged = output<void>();

  readonly activeSection = signal<CurriculumSection>('mappings');
  readonly busy = signal(false);
  readonly feedback = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  // Master catalogs
  readonly categories = signal<CategoryResponse[]>([]);
  readonly boards = signal<BoardResponse[]>([]);
  readonly academicYears = signal<AcademicYearResponse[]>([]);
  readonly classLevels = signal<ClassLevelResponse[]>([]);
  readonly programmes = signal<ProgrammeResponse[]>([]);
  readonly learningOptions = signal<LearningOptionResponse[]>([]);
  readonly subjects = signal<SubjectMasterResponse[]>([]);
  readonly mappings = signal<CurriculumMappingResponse[]>([]);
  readonly mappingSubjects = signal<MappingSubjectResponse[]>([]);
  readonly chapters = signal<ChapterResponse[]>([]);
  readonly topics = signal<TopicResponse[]>([]);

  // Selection cascade state
  readonly selectedMappingId = signal<number | null>(null);
  readonly selectedMappingSubjectId = signal<number | null>(null);
  readonly selectedChapterId = signal<number | null>(null);

  readonly selectedMapping = computed(
    () => this.mappings().find(m => m.id === this.selectedMappingId()) ?? null
  );

  // Inline Create/Edit Forms
  readonly categoryForm = signal({ id: null as number | null, code: '', name: '', description: '', displayOrder: 1 });
  readonly boardForm = signal({ id: null as number | null, code: '', name: '' });
  readonly yearForm = signal({ id: null as number | null, yearCode: '', displayName: '', startDate: '', endDate: '', isCurrent: false });
  readonly classForm = signal({ id: null as number | null, code: '', name: '', gradeOrder: 1, classAliases: '' });
  readonly programmeForm = signal({ id: null as number | null, code: '', name: '' });
  readonly optionForm = signal({ id: null as number | null, code: '', name: '', requiresVideoSession: false, displayOrder: 1 });
  readonly subjectForm = signal({ id: null as number | null, code: '', name: '' });
  readonly mappingForm = signal({
    id: null as number | null,
    academicYearId: null as number | null,
    categoryId: null as number | null,
    boardId: null as number | null,
    classLevelId: null as number | null,
    programmeId: null as number | null,
    pathwayCode: '',
    pathwayName: '',
  });
  readonly attachSubjectForm = signal({ subjectId: null as number | null, displayOrder: 1, learningOptionIds: [] as number[] });
  readonly editingMappingOptionsFor = signal<number | null>(null);
  readonly editingOptionIds = signal<number[]>([]);
  readonly chapterForm = signal({ id: null as number | null, chapterNumber: 1, title: '', description: '' });
  readonly topicForm = signal({ id: null as number | null, topicNumber: 1, title: '', description: '' });

  ngOnInit(): void {
    this.loadAllMasters();
  }

  setSection(section: CurriculumSection): void {
    this.activeSection.set(section);
    this.feedback.set(null);
  }

  loadAllMasters(): void {
    this.busy.set(true);
    this.api.listCategories().subscribe({ next: r => this.categories.set(r.data ?? []) });
    this.api.listBoards().subscribe({ next: r => this.boards.set(r.data ?? []) });
    this.api.listAcademicYears().subscribe({ next: r => this.academicYears.set(r.data ?? []) });
    this.api.listClassLevels().subscribe({ next: r => this.classLevels.set(r.data ?? []) });
    this.api.listProgrammes().subscribe({ next: r => this.programmes.set(r.data ?? []) });
    this.api.listLearningOptions().subscribe({ next: r => this.learningOptions.set(r.data ?? []) });
    this.api.listSubjects(undefined, 0, 100).subscribe({ next: r => this.subjects.set(r.data?.items ?? []) });
    this.api.listMappings({ page: 0, size: 100 }).subscribe({
      next: r => {
        const items = r.data?.items ?? [];
        this.mappings.set(items);
        if (!this.selectedMappingId() && items.length > 0) {
          this.onSelectMapping(items[0].id);
        }
        this.busy.set(false);
      },
      error: err => {
        this.busy.set(false);
        this.feedback.set({ type: 'error', text: this.api.parseError(err, 'Failed to load curriculum data.').message });
      },
    });
  }

  onSelectMapping(mappingId: number | null): void {
    this.selectedMappingId.set(mappingId);
    this.selectedMappingSubjectId.set(null);
    this.selectedChapterId.set(null);
    this.mappingSubjects.set([]);
    this.chapters.set([]);
    this.topics.set([]);
    if (!mappingId) return;

    this.api.listMappingSubjects(mappingId).subscribe({
      next: r => {
        const list = r.data ?? [];
        this.mappingSubjects.set(list);
        if (list.length > 0) {
          this.onSelectMappingSubject(list[0].id);
        }
      },
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  onSelectMappingSubject(mappingSubjectId: number | null): void {
    this.selectedMappingSubjectId.set(mappingSubjectId);
    this.selectedChapterId.set(null);
    this.chapters.set([]);
    this.topics.set([]);
    const mappingId = this.selectedMappingId();
    if (!mappingId || !mappingSubjectId) return;

    this.api.listChapters({ mappingId, mappingSubjectId, page: 0, size: 100 }).subscribe({
      next: r => {
        const list = r.data?.items ?? [];
        this.chapters.set(list);
        if (list.length > 0) {
          this.onSelectChapter(list[0].id);
        }
      },
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  onSelectChapter(chapterId: number | null): void {
    this.selectedChapterId.set(chapterId);
    this.topics.set([]);
    if (!chapterId) return;
    this.api.listTopics({ chapterId, page: 0, size: 100 }).subscribe({
      next: r => this.topics.set(r.data?.items ?? []),
      error: err => this.feedback.set({ type: 'error', text: this.api.parseError(err).message }),
    });
  }

  // ─── Category CRUD ─────────────────────────────────────────────────────────
  saveCategory(): void {
    const f = this.categoryForm();
    const req = { code: f.code.trim(), name: f.name.trim(), description: f.description.trim() || null, displayOrder: Number(f.displayOrder) };
    const call = f.id ? this.api.updateCategory(f.id, req) : this.api.createCategory(req);
    call.subscribe({
      next: () => {
        this.categoryForm.set({ id: null, code: '', name: '', description: '', displayOrder: 1 });
        this.notifySuccess('Category saved.');
        this.loadAllMasters();
      },
      error: err => this.notifyError(err),
    });
  }

  editCategory(c: CategoryResponse): void {
    this.categoryForm.set({ id: c.id, code: c.code, name: c.name, description: c.description ?? '', displayOrder: c.displayOrder });
  }

  toggleCategoryStatus(c: CategoryResponse): void {
    this.api.updateCategoryStatus(c.id, !c.isActive).subscribe({
      next: () => { this.notifySuccess('Category status updated.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  // ─── Board CRUD ────────────────────────────────────────────────────────────
  saveBoard(): void {
    const f = this.boardForm();
    const req = { code: f.code.trim(), name: f.name.trim() };
    const call = f.id ? this.api.updateBoard(f.id, req) : this.api.createBoard(req);
    call.subscribe({
      next: () => { this.boardForm.set({ id: null, code: '', name: '' }); this.notifySuccess('Board saved.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  editBoard(b: BoardResponse): void {
    this.boardForm.set({ id: b.id, code: b.code, name: b.name });
  }

  toggleBoardStatus(b: BoardResponse): void {
    this.api.updateBoardStatus(b.id, !b.isActive).subscribe({
      next: () => { this.notifySuccess('Board status updated.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  // ─── Academic Year CRUD ────────────────────────────────────────────────────
  saveYear(): void {
    const f = this.yearForm();
    const req = {
      yearCode: f.yearCode.trim(),
      displayName: f.displayName.trim(),
      startDate: f.startDate || null,
      endDate: f.endDate || null,
      isCurrent: f.isCurrent,
    };
    const call = f.id ? this.api.updateAcademicYear(f.id, req) : this.api.createAcademicYear(req);
    call.subscribe({
      next: () => {
        this.yearForm.set({ id: null, yearCode: '', displayName: '', startDate: '', endDate: '', isCurrent: false });
        this.notifySuccess('Academic year saved.');
        this.loadAllMasters();
      },
      error: err => this.notifyError(err),
    });
  }

  editYear(y: AcademicYearResponse): void {
    this.yearForm.set({
      id: y.id,
      yearCode: y.yearCode,
      displayName: y.displayName,
      startDate: y.startDate ?? '',
      endDate: y.endDate ?? '',
      isCurrent: y.isCurrent,
    });
  }

  toggleYearStatus(y: AcademicYearResponse): void {
    this.api.updateAcademicYearStatus(y.id, !y.isActive).subscribe({
      next: () => { this.notifySuccess('Academic year status updated.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  // ─── Class Level CRUD ──────────────────────────────────────────────────────
  saveClassLevel(): void {
    const f = this.classForm();
    const req = { code: f.code.trim(), name: f.name.trim(), gradeOrder: Number(f.gradeOrder), classAliases: f.classAliases.trim() };
    const call = f.id ? this.api.updateClassLevel(f.id, req) : this.api.createClassLevel(req);
    call.subscribe({
      next: () => {
        this.classForm.set({ id: null, code: '', name: '', gradeOrder: 1, classAliases: '' });
        this.notifySuccess('Class level saved.');
        this.loadAllMasters();
      },
      error: err => this.notifyError(err),
    });
  }

  editClassLevel(c: ClassLevelResponse): void {
    this.classForm.set({ id: c.id, code: c.code, name: c.name, gradeOrder: c.gradeOrder, classAliases: c.classAliases });
  }

  toggleClassStatus(c: ClassLevelResponse): void {
    this.api.updateClassLevelStatus(c.id, !c.isActive).subscribe({
      next: () => { this.notifySuccess('Class level status updated.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  // ─── Programme & Learning Option CRUD ──────────────────────────────────────
  saveProgramme(): void {
    const f = this.programmeForm();
    const req = { code: f.code.trim(), name: f.name.trim() };
    const call = f.id ? this.api.updateProgramme(f.id, req) : this.api.createProgramme(req);
    call.subscribe({
      next: () => { this.programmeForm.set({ id: null, code: '', name: '' }); this.notifySuccess('Programme saved.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  editProgramme(p: ProgrammeResponse): void {
    this.programmeForm.set({ id: p.id, code: p.code, name: p.name });
  }

  toggleProgrammeStatus(p: ProgrammeResponse): void {
    this.api.updateProgrammeStatus(p.id, !p.isActive).subscribe({
      next: () => { this.notifySuccess('Programme status updated.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  saveLearningOption(): void {
    const f = this.optionForm();
    const req = { code: f.code.trim(), name: f.name.trim(), requiresVideoSession: f.requiresVideoSession, displayOrder: Number(f.displayOrder) };
    const call = f.id ? this.api.updateLearningOption(f.id, req) : this.api.createLearningOption(req);
    call.subscribe({
      next: () => {
        this.optionForm.set({ id: null, code: '', name: '', requiresVideoSession: false, displayOrder: 1 });
        this.notifySuccess('Learning option saved.');
        this.loadAllMasters();
      },
      error: err => this.notifyError(err),
    });
  }

  editLearningOption(o: LearningOptionResponse): void {
    this.optionForm.set({ id: o.id, code: o.code, name: o.name, requiresVideoSession: o.requiresVideoSession, displayOrder: o.displayOrder });
  }

  toggleLearningOptionStatus(o: LearningOptionResponse): void {
    this.api.updateLearningOptionStatus(o.id, !o.isActive).subscribe({
      next: () => { this.notifySuccess('Learning option status updated.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  // ─── Subject Master CRUD ───────────────────────────────────────────────────
  saveSubject(): void {
    const f = this.subjectForm();
    const req = { code: f.code.trim(), name: f.name.trim() };
    const call = f.id ? this.api.updateSubject(f.id, req) : this.api.createSubject(req);
    call.subscribe({
      next: () => { this.subjectForm.set({ id: null, code: '', name: '' }); this.notifySuccess('Subject saved.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  editSubject(s: SubjectMasterResponse): void {
    this.subjectForm.set({ id: s.id, code: s.code, name: s.name });
  }

  toggleSubjectStatus(s: SubjectMasterResponse): void {
    this.api.updateSubjectStatus(s.id, !s.isActive).subscribe({
      next: () => { this.notifySuccess('Subject status updated.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  // ─── Curriculum Mappings (Pathways) ────────────────────────────────────────
  saveMapping(): void {
    const f = this.mappingForm();
    if (!f.academicYearId || !f.categoryId || !f.classLevelId) return;
    const req = {
      academicYearId: Number(f.academicYearId),
      categoryId: Number(f.categoryId),
      boardId: f.boardId ? Number(f.boardId) : null,
      classLevelId: Number(f.classLevelId),
      programmeId: f.programmeId ? Number(f.programmeId) : null,
      pathwayCode: f.pathwayCode.trim(),
      pathwayName: f.pathwayName.trim(),
    };
    const call = f.id ? this.api.updateMapping(f.id, req) : this.api.createMapping(req);
    call.subscribe({
      next: () => {
        this.mappingForm.set({
          id: null, academicYearId: null, categoryId: null, boardId: null,
          classLevelId: null, programmeId: null, pathwayCode: '', pathwayName: '',
        });
        this.notifySuccess('Curriculum mapping saved.');
        this.loadAllMasters();
      },
      error: err => this.notifyError(err),
    });
  }

  editMapping(m: CurriculumMappingResponse): void {
    this.mappingForm.set({
      id: m.id,
      academicYearId: m.academicYearId,
      categoryId: m.categoryId,
      boardId: m.boardId,
      classLevelId: m.classLevelId,
      programmeId: m.programmeId,
      pathwayCode: m.pathwayCode,
      pathwayName: m.pathwayName,
    });
  }

  toggleMappingStatus(m: CurriculumMappingResponse): void {
    this.api.updateMappingStatus(m.id, !m.isActive).subscribe({
      next: () => { this.notifySuccess('Mapping status updated.'); this.loadAllMasters(); },
      error: err => this.notifyError(err),
    });
  }

  // ─── Mapping Subjects & Options ────────────────────────────────────────────
  toggleAttachOption(optionId: number): void {
    const current = this.attachSubjectForm().learningOptionIds;
    const next = current.includes(optionId) ? current.filter(id => id !== optionId) : [...current, optionId];
    this.attachSubjectForm.update(f => ({ ...f, learningOptionIds: next }));
  }

  attachSubjectToSelectedMapping(): void {
    const mappingId = this.selectedMappingId();
    const f = this.attachSubjectForm();
    if (!mappingId || !f.subjectId) return;
    this.api.addSubjectToMapping(mappingId, {
      subjectId: Number(f.subjectId),
      displayOrder: Number(f.displayOrder),
      learningOptionIds: f.learningOptionIds,
    }).subscribe({
      next: () => {
        this.attachSubjectForm.set({ subjectId: null, displayOrder: this.mappingSubjects().length + 1, learningOptionIds: [] });
        this.notifySuccess('Subject linked to pathway.');
        this.onSelectMapping(mappingId);
        this.mastersChanged.emit();
      },
      error: err => this.notifyError(err),
    });
  }

  startEditMappingOptions(ms: MappingSubjectResponse): void {
    this.editingMappingOptionsFor.set(ms.id);
    this.editingOptionIds.set(ms.enabledOptions.map(o => o.id));
  }

  toggleEditingMappingOption(optionId: number): void {
    const current = this.editingOptionIds();
    this.editingOptionIds.set(current.includes(optionId) ? current.filter(id => id !== optionId) : [...current, optionId]);
  }

  saveMappingSubjectOptions(msId: number): void {
    this.api.updateMappingSubjectOptions(msId, this.editingOptionIds()).subscribe({
      next: () => {
        this.editingMappingOptionsFor.set(null);
        this.notifySuccess('Enabled learning options updated.');
        this.onSelectMapping(this.selectedMappingId());
      },
      error: err => this.notifyError(err),
    });
  }

  toggleMappingSubjectStatus(ms: MappingSubjectResponse): void {
    this.api.updateMappingSubjectStatus(ms.id, !ms.isActive).subscribe({
      next: () => { this.notifySuccess('Mapping subject status updated.'); this.onSelectMapping(this.selectedMappingId()); },
      error: err => this.notifyError(err),
    });
  }

  // ─── Chapters & Topics ─────────────────────────────────────────────────────
  saveChapter(): void {
    const mappingId = this.selectedMappingId();
    const mappingSubjectId = this.selectedMappingSubjectId();
    const f = this.chapterForm();
    if (!mappingId || !mappingSubjectId) return;
    const req = {
      mappingId,
      mappingSubjectId,
      chapterNumber: Number(f.chapterNumber),
      title: f.title.trim(),
      description: f.description.trim() || null,
    };
    const call = f.id ? this.api.updateChapter(f.id, req) : this.api.createChapter(req);
    call.subscribe({
      next: () => {
        this.chapterForm.set({ id: null, chapterNumber: this.chapters().length + 1, title: '', description: '' });
        this.notifySuccess('Chapter saved.');
        this.onSelectMappingSubject(mappingSubjectId);
        this.mastersChanged.emit();
      },
      error: err => this.notifyError(err),
    });
  }

  editChapter(ch: ChapterResponse): void {
    this.chapterForm.set({ id: ch.id, chapterNumber: ch.chapterNumber, title: ch.title, description: ch.description ?? '' });
  }

  toggleChapterStatus(ch: ChapterResponse): void {
    this.api.updateChapterStatus(ch.id, !ch.isActive).subscribe({
      next: () => { this.notifySuccess('Chapter status updated.'); this.onSelectMappingSubject(this.selectedMappingSubjectId()); },
      error: err => this.notifyError(err),
    });
  }

  toggleChapterPublish(ch: ChapterResponse): void {
    const published = ch.status !== 'PUBLISHED';
    this.api.publishChapter(ch.id, published).subscribe({
      next: () => {
        this.notifySuccess(published ? 'Chapter published.' : 'Chapter unpublished.');
        this.onSelectMappingSubject(this.selectedMappingSubjectId());
        this.mastersChanged.emit();
      },
      error: err => this.notifyError(err),
    });
  }

  saveTopic(): void {
    const chapterId = this.selectedChapterId();
    const f = this.topicForm();
    if (!chapterId) return;
    const req = {
      chapterId,
      topicNumber: Number(f.topicNumber),
      title: f.title.trim(),
      description: f.description.trim() || null,
    };
    const call = f.id ? this.api.updateTopic(f.id, req) : this.api.createTopic(req);
    call.subscribe({
      next: () => {
        this.topicForm.set({ id: null, topicNumber: this.topics().length + 1, title: '', description: '' });
        this.notifySuccess('Topic saved.');
        this.onSelectChapter(chapterId);
        this.mastersChanged.emit();
      },
      error: err => this.notifyError(err),
    });
  }

  editTopic(t: TopicResponse): void {
    this.topicForm.set({ id: t.id, topicNumber: t.topicNumber, title: t.title, description: t.description ?? '' });
  }

  toggleTopicStatus(t: TopicResponse): void {
    this.api.updateTopicStatus(t.id, !t.isActive).subscribe({
      next: () => { this.notifySuccess('Topic status updated.'); this.onSelectChapter(this.selectedChapterId()); },
      error: err => this.notifyError(err),
    });
  }

  private notifySuccess(text: string): void {
    this.feedback.set({ type: 'success', text });
    this.mastersChanged.emit();
  }

  private notifyError(err: unknown): void {
    this.feedback.set({ type: 'error', text: this.api.parseError(err).message });
  }
}
