import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiEnvelope } from '@core/services/profile-api';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';
import {
  AcademicYearRequest,
  AcademicYearResponse,
  AdminResourceResponse,
  AnimationSessionResponse,
  AuditLogResponse,
  BoardRequest,
  BoardResponse,
  CategoryRequest,
  CategoryResponse,
  ChapterRequest,
  ChapterResponse,
  ClassLevelRequest,
  ClassLevelResponse,
  ConfigureSchoolRequest,
  CreateStudentOverrideRequest,
  CurriculumMappingRequest,
  CurriculumMappingResponse,
  ElearningPageResponse,
  LearningOptionRequest,
  LearningOptionResponse,
  MappingSubjectRequest,
  MappingSubjectResponse,
  MeaningfulActivityType,
  ParsedApiError,
  ProcessingJobStatusResponse,
  ProgrammeRequest,
  ProgrammeResponse,
  SchoolAdminOverviewResponse,
  SchoolConfigResponse,
  SchoolListItemResponse,
  SignedMediaUrlResponse,
  StudentAcademicProfileResponse,
  StudentChapterResponse,
  StudentOverrideResponse,
  StudentPathwaySummary,
  StudentResourceResponse,
  StudentSubjectResponse,
  StudentTopicResponse,
  SubjectMasterRequest,
  SubjectMasterResponse,
  TopicRequest,
  TopicResponse,
  UploadInitRequest,
  UploadInitResponse,
} from '../models/elearning.models';

export const ANIMATION_SESSION_HEADER = 'X-Animation-Session';

@Injectable({
  providedIn: 'root',
})
export class ElearningApiService {
  private readonly http = inject(HttpClient);
  private readonly adminBase = `${environment.apiUrl}/api/tapaxe-admin/elearning`;
  private readonly schoolAdminBase = `${environment.apiUrl}/api/school-admin/elearning`;
  private readonly studentBase = `${environment.apiUrl}/api/student/elearning`;

  // ─── Super Admin Curriculum Masters ────────────────────────────────────────

  listCategories(): Observable<ApiEnvelope<CategoryResponse[]>> {
    return this.http.get<ApiEnvelope<CategoryResponse[]>>(`${this.adminBase}/categories`);
  }

  createCategory(body: CategoryRequest): Observable<ApiEnvelope<CategoryResponse>> {
    return this.http.post<ApiEnvelope<CategoryResponse>>(`${this.adminBase}/categories`, body);
  }

  updateCategory(id: number, body: CategoryRequest): Observable<ApiEnvelope<CategoryResponse>> {
    return this.http.put<ApiEnvelope<CategoryResponse>>(`${this.adminBase}/categories/${id}`, body);
  }

  updateCategoryStatus(id: number, isActive: boolean): Observable<ApiEnvelope<CategoryResponse>> {
    return this.http.patch<ApiEnvelope<CategoryResponse>>(`${this.adminBase}/categories/${id}/status`, { isActive });
  }

  deleteCategory(id: number): Observable<ApiEnvelope<void>> {
    return this.http.delete<ApiEnvelope<void>>(`${this.adminBase}/categories/${id}`);
  }

  listBoards(): Observable<ApiEnvelope<BoardResponse[]>> {
    return this.http.get<ApiEnvelope<BoardResponse[]>>(`${this.adminBase}/boards`);
  }

  createBoard(body: BoardRequest): Observable<ApiEnvelope<BoardResponse>> {
    return this.http.post<ApiEnvelope<BoardResponse>>(`${this.adminBase}/boards`, body);
  }

  updateBoard(id: number, body: BoardRequest): Observable<ApiEnvelope<BoardResponse>> {
    return this.http.put<ApiEnvelope<BoardResponse>>(`${this.adminBase}/boards/${id}`, body);
  }

  updateBoardStatus(id: number, isActive: boolean): Observable<ApiEnvelope<BoardResponse>> {
    return this.http.patch<ApiEnvelope<BoardResponse>>(`${this.adminBase}/boards/${id}/status`, { isActive });
  }

  deleteBoard(id: number): Observable<ApiEnvelope<void>> {
    return this.http.delete<ApiEnvelope<void>>(`${this.adminBase}/boards/${id}`);
  }

  listAcademicYears(): Observable<ApiEnvelope<AcademicYearResponse[]>> {
    return this.http.get<ApiEnvelope<AcademicYearResponse[]>>(`${this.adminBase}/academic-years`);
  }

  createAcademicYear(body: AcademicYearRequest): Observable<ApiEnvelope<AcademicYearResponse>> {
    return this.http.post<ApiEnvelope<AcademicYearResponse>>(`${this.adminBase}/academic-years`, body);
  }

  updateAcademicYear(id: number, body: AcademicYearRequest): Observable<ApiEnvelope<AcademicYearResponse>> {
    return this.http.put<ApiEnvelope<AcademicYearResponse>>(`${this.adminBase}/academic-years/${id}`, body);
  }

  updateAcademicYearStatus(id: number, isActive: boolean): Observable<ApiEnvelope<AcademicYearResponse>> {
    return this.http.patch<ApiEnvelope<AcademicYearResponse>>(`${this.adminBase}/academic-years/${id}/status`, { isActive });
  }

  listClassLevels(): Observable<ApiEnvelope<ClassLevelResponse[]>> {
    return this.http.get<ApiEnvelope<ClassLevelResponse[]>>(`${this.adminBase}/class-levels`);
  }

  createClassLevel(body: ClassLevelRequest): Observable<ApiEnvelope<ClassLevelResponse>> {
    return this.http.post<ApiEnvelope<ClassLevelResponse>>(`${this.adminBase}/class-levels`, body);
  }

  updateClassLevel(id: number, body: ClassLevelRequest): Observable<ApiEnvelope<ClassLevelResponse>> {
    return this.http.put<ApiEnvelope<ClassLevelResponse>>(`${this.adminBase}/class-levels/${id}`, body);
  }

  updateClassLevelStatus(id: number, isActive: boolean): Observable<ApiEnvelope<ClassLevelResponse>> {
    return this.http.patch<ApiEnvelope<ClassLevelResponse>>(`${this.adminBase}/class-levels/${id}/status`, { isActive });
  }

  listProgrammes(): Observable<ApiEnvelope<ProgrammeResponse[]>> {
    return this.http.get<ApiEnvelope<ProgrammeResponse[]>>(`${this.adminBase}/programmes`);
  }

  createProgramme(body: ProgrammeRequest): Observable<ApiEnvelope<ProgrammeResponse>> {
    return this.http.post<ApiEnvelope<ProgrammeResponse>>(`${this.adminBase}/programmes`, body);
  }

  updateProgramme(id: number, body: ProgrammeRequest): Observable<ApiEnvelope<ProgrammeResponse>> {
    return this.http.put<ApiEnvelope<ProgrammeResponse>>(`${this.adminBase}/programmes/${id}`, body);
  }

  updateProgrammeStatus(id: number, isActive: boolean): Observable<ApiEnvelope<ProgrammeResponse>> {
    return this.http.patch<ApiEnvelope<ProgrammeResponse>>(`${this.adminBase}/programmes/${id}/status`, { isActive });
  }

  listLearningOptions(): Observable<ApiEnvelope<LearningOptionResponse[]>> {
    return this.http.get<ApiEnvelope<LearningOptionResponse[]>>(`${this.adminBase}/learning-options`);
  }

  createLearningOption(body: LearningOptionRequest): Observable<ApiEnvelope<LearningOptionResponse>> {
    return this.http.post<ApiEnvelope<LearningOptionResponse>>(`${this.adminBase}/learning-options`, body);
  }

  updateLearningOption(id: number, body: LearningOptionRequest): Observable<ApiEnvelope<LearningOptionResponse>> {
    return this.http.put<ApiEnvelope<LearningOptionResponse>>(`${this.adminBase}/learning-options/${id}`, body);
  }

  updateLearningOptionStatus(id: number, isActive: boolean): Observable<ApiEnvelope<LearningOptionResponse>> {
    return this.http.patch<ApiEnvelope<LearningOptionResponse>>(`${this.adminBase}/learning-options/${id}/status`, { isActive });
  }

  // ─── Curriculum Mappings, Subjects, Chapters, Topics ───────────────────────

  listMappings(filters?: {
    academicYearId?: number;
    categoryId?: number;
    boardId?: number;
    classLevelId?: number;
    activeOnly?: boolean;
    search?: string;
    page?: number;
    size?: number;
  }): Observable<ApiEnvelope<ElearningPageResponse<CurriculumMappingResponse>>> {
    let params = new HttpParams()
      .set('page', String(filters?.page ?? 0))
      .set('size', String(filters?.size ?? 100));
    if (filters?.academicYearId != null) params = params.set('academicYearId', String(filters.academicYearId));
    if (filters?.categoryId != null) params = params.set('categoryId', String(filters.categoryId));
    if (filters?.boardId != null) params = params.set('boardId', String(filters.boardId));
    if (filters?.classLevelId != null) params = params.set('classLevelId', String(filters.classLevelId));
    if (filters?.activeOnly != null) params = params.set('activeOnly', String(filters.activeOnly));
    if (filters?.search) params = params.set('search', filters.search);
    return this.http.get<ApiEnvelope<ElearningPageResponse<CurriculumMappingResponse>>>(`${this.adminBase}/mappings`, { params });
  }

  createMapping(body: CurriculumMappingRequest): Observable<ApiEnvelope<CurriculumMappingResponse>> {
    return this.http.post<ApiEnvelope<CurriculumMappingResponse>>(`${this.adminBase}/mappings`, body);
  }

  updateMapping(id: number, body: CurriculumMappingRequest): Observable<ApiEnvelope<CurriculumMappingResponse>> {
    return this.http.put<ApiEnvelope<CurriculumMappingResponse>>(`${this.adminBase}/mappings/${id}`, body);
  }

  updateMappingStatus(id: number, isActive: boolean): Observable<ApiEnvelope<CurriculumMappingResponse>> {
    return this.http.patch<ApiEnvelope<CurriculumMappingResponse>>(`${this.adminBase}/mappings/${id}/status`, { isActive });
  }

  listSubjects(search?: string, page = 0, size = 100): Observable<ApiEnvelope<ElearningPageResponse<SubjectMasterResponse>>> {
    let params = new HttpParams().set('page', String(page)).set('size', String(size));
    if (search) params = params.set('search', search);
    return this.http.get<ApiEnvelope<ElearningPageResponse<SubjectMasterResponse>>>(`${this.adminBase}/subjects`, { params });
  }

  createSubject(body: SubjectMasterRequest): Observable<ApiEnvelope<SubjectMasterResponse>> {
    return this.http.post<ApiEnvelope<SubjectMasterResponse>>(`${this.adminBase}/subjects`, body);
  }

  updateSubject(id: number, body: SubjectMasterRequest): Observable<ApiEnvelope<SubjectMasterResponse>> {
    return this.http.put<ApiEnvelope<SubjectMasterResponse>>(`${this.adminBase}/subjects/${id}`, body);
  }

  updateSubjectStatus(id: number, isActive: boolean): Observable<ApiEnvelope<SubjectMasterResponse>> {
    return this.http.patch<ApiEnvelope<SubjectMasterResponse>>(`${this.adminBase}/subjects/${id}/status`, { isActive });
  }

  listMappingSubjects(mappingId: number): Observable<ApiEnvelope<MappingSubjectResponse[]>> {
    return this.http.get<ApiEnvelope<MappingSubjectResponse[]>>(`${this.adminBase}/mappings/${mappingId}/subjects`);
  }

  addSubjectToMapping(mappingId: number, body: MappingSubjectRequest): Observable<ApiEnvelope<MappingSubjectResponse>> {
    return this.http.post<ApiEnvelope<MappingSubjectResponse>>(`${this.adminBase}/mappings/${mappingId}/subjects`, body);
  }

  updateMappingSubjectOptions(mappingSubjectId: number, learningOptionIds: number[]): Observable<ApiEnvelope<MappingSubjectResponse>> {
    return this.http.put<ApiEnvelope<MappingSubjectResponse>>(
      `${this.adminBase}/mapping-subjects/${mappingSubjectId}/options`,
      { learningOptionIds }
    );
  }

  updateMappingSubjectStatus(mappingSubjectId: number, isActive: boolean): Observable<ApiEnvelope<MappingSubjectResponse>> {
    return this.http.patch<ApiEnvelope<MappingSubjectResponse>>(
      `${this.adminBase}/mapping-subjects/${mappingSubjectId}/status`,
      { isActive }
    );
  }

  listChapters(filters?: {
    mappingId?: number;
    mappingSubjectId?: number;
    status?: string;
    search?: string;
    page?: number;
    size?: number;
  }): Observable<ApiEnvelope<ElearningPageResponse<ChapterResponse>>> {
    let params = new HttpParams()
      .set('page', String(filters?.page ?? 0))
      .set('size', String(filters?.size ?? 100));
    if (filters?.mappingId != null) params = params.set('mappingId', String(filters.mappingId));
    if (filters?.mappingSubjectId != null) params = params.set('mappingSubjectId', String(filters.mappingSubjectId));
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.search) params = params.set('search', filters.search);
    return this.http.get<ApiEnvelope<ElearningPageResponse<ChapterResponse>>>(`${this.adminBase}/chapters`, { params });
  }

  createChapter(body: ChapterRequest): Observable<ApiEnvelope<ChapterResponse>> {
    return this.http.post<ApiEnvelope<ChapterResponse>>(`${this.adminBase}/chapters`, body);
  }

  updateChapter(id: number, body: ChapterRequest): Observable<ApiEnvelope<ChapterResponse>> {
    return this.http.put<ApiEnvelope<ChapterResponse>>(`${this.adminBase}/chapters/${id}`, body);
  }

  updateChapterStatus(id: number, isActive: boolean): Observable<ApiEnvelope<ChapterResponse>> {
    return this.http.patch<ApiEnvelope<ChapterResponse>>(`${this.adminBase}/chapters/${id}/status`, { isActive });
  }

  publishChapter(id: number, published: boolean): Observable<ApiEnvelope<ChapterResponse>> {
    return this.http.patch<ApiEnvelope<ChapterResponse>>(`${this.adminBase}/chapters/${id}/publish`, { published });
  }

  listTopics(filters?: {
    chapterId?: number;
    search?: string;
    page?: number;
    size?: number;
  }): Observable<ApiEnvelope<ElearningPageResponse<TopicResponse>>> {
    let params = new HttpParams()
      .set('page', String(filters?.page ?? 0))
      .set('size', String(filters?.size ?? 100));
    if (filters?.chapterId != null) params = params.set('chapterId', String(filters.chapterId));
    if (filters?.search) params = params.set('search', filters.search);
    return this.http.get<ApiEnvelope<ElearningPageResponse<TopicResponse>>>(`${this.adminBase}/topics`, { params });
  }

  createTopic(body: TopicRequest): Observable<ApiEnvelope<TopicResponse>> {
    return this.http.post<ApiEnvelope<TopicResponse>>(`${this.adminBase}/topics`, body);
  }

  updateTopic(id: number, body: TopicRequest): Observable<ApiEnvelope<TopicResponse>> {
    return this.http.put<ApiEnvelope<TopicResponse>>(`${this.adminBase}/topics/${id}`, body);
  }

  updateTopicStatus(id: number, isActive: boolean): Observable<ApiEnvelope<TopicResponse>> {
    return this.http.patch<ApiEnvelope<TopicResponse>>(`${this.adminBase}/topics/${id}/status`, { isActive });
  }

  // ─── Schools, Overrides & Audit Logs ───────────────────────────────────────

  listSchools(search?: string, page = 0, size = 50): Observable<ApiEnvelope<ElearningPageResponse<SchoolListItemResponse>>> {
    let params = new HttpParams().set('page', String(page)).set('size', String(size));
    if (search) params = params.set('search', search);
    return this.http.get<ApiEnvelope<ElearningPageResponse<SchoolListItemResponse>>>(`${this.adminBase}/schools`, { params });
  }

  getSchoolConfig(schoolId: number): Observable<ApiEnvelope<SchoolConfigResponse>> {
    return this.http.get<ApiEnvelope<SchoolConfigResponse>>(`${this.adminBase}/schools/${schoolId}/config`);
  }

  configureSchool(schoolId: number, body: ConfigureSchoolRequest): Observable<ApiEnvelope<SchoolConfigResponse>> {
    return this.http.put<ApiEnvelope<SchoolConfigResponse>>(`${this.adminBase}/schools/${schoolId}/config`, body);
  }

  listOverrides(filters?: {
    studentUserId?: number;
    schoolId?: number;
    page?: number;
    size?: number;
  }): Observable<ApiEnvelope<ElearningPageResponse<StudentOverrideResponse>>> {
    let params = new HttpParams()
      .set('page', String(filters?.page ?? 0))
      .set('size', String(filters?.size ?? 50));
    if (filters?.studentUserId != null) params = params.set('studentUserId', String(filters.studentUserId));
    if (filters?.schoolId != null) params = params.set('schoolId', String(filters.schoolId));
    return this.http.get<ApiEnvelope<ElearningPageResponse<StudentOverrideResponse>>>(`${this.adminBase}/overrides`, { params });
  }

  createOverride(body: CreateStudentOverrideRequest): Observable<ApiEnvelope<StudentOverrideResponse>> {
    return this.http.post<ApiEnvelope<StudentOverrideResponse>>(`${this.adminBase}/overrides`, body);
  }

  updateOverrideStatus(overrideId: number, isActive: boolean): Observable<ApiEnvelope<StudentOverrideResponse>> {
    return this.http.patch<ApiEnvelope<StudentOverrideResponse>>(`${this.adminBase}/overrides/${overrideId}/status`, { isActive });
  }

  listAuditLogs(filters?: {
    actionType?: string;
    schoolId?: number;
    page?: number;
    size?: number;
  }): Observable<ApiEnvelope<ElearningPageResponse<AuditLogResponse>>> {
    let params = new HttpParams()
      .set('page', String(filters?.page ?? 0))
      .set('size', String(filters?.size ?? 50));
    if (filters?.actionType) params = params.set('actionType', filters.actionType);
    if (filters?.schoolId != null) params = params.set('schoolId', String(filters.schoolId));
    return this.http.get<ApiEnvelope<ElearningPageResponse<AuditLogResponse>>>(`${this.adminBase}/audit-logs`, { params });
  }

  // ─── Super Admin Media Upload & Publishing ─────────────────────────────────

  listAdminResources(filters?: {
    mappingId?: number;
    chapterId?: number;
    status?: string;
    page?: number;
    size?: number;
  }): Observable<ApiEnvelope<ElearningPageResponse<AdminResourceResponse>>> {
    let params = new HttpParams()
      .set('page', String(filters?.page ?? 0))
      .set('size', String(filters?.size ?? 50));
    if (filters?.mappingId != null) params = params.set('mappingId', String(filters.mappingId));
    if (filters?.chapterId != null) params = params.set('chapterId', String(filters.chapterId));
    if (filters?.status) params = params.set('status', filters.status);
    return this.http.get<ApiEnvelope<ElearningPageResponse<AdminResourceResponse>>>(`${this.adminBase}/resources`, { params });
  }

  getAdminResource(resourceId: number): Observable<ApiEnvelope<AdminResourceResponse>> {
    return this.http.get<ApiEnvelope<AdminResourceResponse>>(`${this.adminBase}/resources/${resourceId}`);
  }

  initiateUpload(body: UploadInitRequest): Observable<ApiEnvelope<UploadInitResponse>> {
    return this.http.post<ApiEnvelope<UploadInitResponse>>(`${this.adminBase}/resources/upload-init`, body);
  }

  completeUpload(fileId: number, expectedBytes?: number): Observable<ApiEnvelope<ProcessingJobStatusResponse>> {
    return this.http.post<ApiEnvelope<ProcessingJobStatusResponse>>(
      `${this.adminBase}/resource-files/${fileId}/upload-complete`,
      expectedBytes != null ? { expectedBytes } : {}
    );
  }

  getProcessingStatus(fileId: number): Observable<ApiEnvelope<ProcessingJobStatusResponse>> {
    return this.http.get<ApiEnvelope<ProcessingJobStatusResponse>>(`${this.adminBase}/resource-files/${fileId}/status`);
  }

  retryProcessing(fileId: number): Observable<ApiEnvelope<ProcessingJobStatusResponse>> {
    return this.http.post<ApiEnvelope<ProcessingJobStatusResponse>>(`${this.adminBase}/resource-files/${fileId}/retry`, {});
  }

  getAdminPreviewUrl(fileId: number, assetType: 'AUTO' | 'OPTIMIZED' | 'PREVIEW' = 'AUTO'): Observable<ApiEnvelope<SignedMediaUrlResponse>> {
    const params = new HttpParams().set('assetType', assetType);
    return this.http.get<ApiEnvelope<SignedMediaUrlResponse>>(`${this.adminBase}/resource-files/${fileId}/preview-url`, { params });
  }

  publishResource(resourceId: number, published: boolean, resourceFileId?: number): Observable<ApiEnvelope<AdminResourceResponse>> {
    return this.http.patch<ApiEnvelope<AdminResourceResponse>>(`${this.adminBase}/resources/${resourceId}/publish`, {
      published,
      ...(resourceFileId != null ? { resourceFileId } : {}),
    });
  }

  /**
   * Executes direct browser PUT against the backend-issued presigned S3 URL.
   * Uses native XMLHttpRequest instead of Angular HttpClient so TAPAXE Authorization
   * headers are NEVER appended to SigV4 presigned storage requests and byte-level
   * upload progress is accurately reported.
   */
  uploadFileToPresignedUrl(
    uploadUrl: string,
    file: File,
    mimeType: string,
    onProgress?: (percent: number, loadedBytes: number, totalBytes: number) => void,
    abortSignal?: AbortSignal
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', uploadUrl, true);
      xhr.setRequestHeader('Content-Type', mimeType || file.type || 'application/octet-stream');

      const onAbort = () => {
        xhr.abort();
      };
      if (abortSignal) {
        if (abortSignal.aborted) {
          reject(new Error('Upload cancelled'));
          return;
        }
        abortSignal.addEventListener('abort', onAbort, { once: true });
      }

      xhr.upload.onprogress = (event) => {
        if (!onProgress) return;
        const total = event.lengthComputable && event.total > 0 ? event.total : file.size;
        const percent = total > 0 ? Math.min(100, Math.round((event.loaded / total) * 100)) : 0;
        onProgress(percent, event.loaded, total);
      };

      xhr.onload = () => {
        abortSignal?.removeEventListener('abort', onAbort);
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100, file.size, file.size);
          resolve();
        } else {
          reject(new Error(`Direct storage upload failed (HTTP ${xhr.status})`));
        }
      };

      xhr.onerror = () => {
        abortSignal?.removeEventListener('abort', onAbort);
        reject(new Error('Direct storage upload network or CORS error'));
      };

      xhr.onabort = () => {
        abortSignal?.removeEventListener('abort', onAbort);
        reject(new Error('Upload cancelled'));
      };

      xhr.send(file);
    });
  }

  // ─── School Admin (Read-only) ──────────────────────────────────────────────

  getSchoolAdminOverview(): Observable<ApiEnvelope<SchoolAdminOverviewResponse>> {
    return this.http.get<ApiEnvelope<SchoolAdminOverviewResponse>>(`${this.schoolAdminBase}/overview`);
  }

  // ─── Student E-Learning Explorer & Media ───────────────────────────────────

  getStudentProfile(): Observable<ApiEnvelope<StudentAcademicProfileResponse>> {
    return this.http.get<ApiEnvelope<StudentAcademicProfileResponse>>(`${this.studentBase}/profile`);
  }

  listStudentPathways(): Observable<ApiEnvelope<StudentPathwaySummary[]>> {
    return this.http.get<ApiEnvelope<StudentPathwaySummary[]>>(`${this.studentBase}/pathways`);
  }

  listStudentSubjects(mappingId: number): Observable<ApiEnvelope<StudentSubjectResponse[]>> {
    return this.http.get<ApiEnvelope<StudentSubjectResponse[]>>(`${this.studentBase}/pathways/${mappingId}/subjects`);
  }

  listStudentChapters(mappingSubjectId: number): Observable<ApiEnvelope<StudentChapterResponse[]>> {
    return this.http.get<ApiEnvelope<StudentChapterResponse[]>>(`${this.studentBase}/subjects/${mappingSubjectId}/chapters`);
  }

  listStudentTopics(chapterId: number): Observable<ApiEnvelope<StudentTopicResponse[]>> {
    return this.http.get<ApiEnvelope<StudentTopicResponse[]>>(`${this.studentBase}/chapters/${chapterId}/topics`);
  }

  listStudentResources(
    chapterId: number,
    filters?: { topicId?: number | null; learningOptionCode?: string | null; page?: number; size?: number }
  ): Observable<ApiEnvelope<ElearningPageResponse<StudentResourceResponse>>> {
    let params = new HttpParams()
      .set('page', String(filters?.page ?? 0))
      .set('size', String(filters?.size ?? 50));
    if (filters?.topicId != null) params = params.set('topicId', String(filters.topicId));
    if (filters?.learningOptionCode) params = params.set('learningOptionCode', filters.learningOptionCode);
    return this.http.get<ApiEnvelope<ElearningPageResponse<StudentResourceResponse>>>(
      `${this.studentBase}/chapters/${chapterId}/resources`,
      { params }
    );
  }

  getStudentResource(resourceId: number): Observable<ApiEnvelope<StudentResourceResponse>> {
    return this.http.get<ApiEnvelope<StudentResourceResponse>>(`${this.studentBase}/resources/${resourceId}`);
  }

  getStudentMediaUrl(
    resourceId: number,
    assetType: 'AUTO' | 'OPTIMIZED' | 'PREVIEW' = 'AUTO',
    animationSessionToken?: string | null
  ): Observable<ApiEnvelope<SignedMediaUrlResponse>> {
    const params = new HttpParams().set('assetType', assetType);
    const headers = animationSessionToken
      ? new HttpHeaders({ [ANIMATION_SESSION_HEADER]: animationSessionToken })
      : undefined;
    return this.http.get<ApiEnvelope<SignedMediaUrlResponse>>(`${this.studentBase}/resources/${resourceId}/media-url`, {
      params,
      ...(headers ? { headers } : {}),
    });
  }

  // ─── Animation Session Security Endpoints ──────────────────────────────────

  startAnimationSession(resourceId: number): Observable<ApiEnvelope<AnimationSessionResponse>> {
    return this.http.post<ApiEnvelope<AnimationSessionResponse>>(
      `${this.studentBase}/resources/${resourceId}/animation-session`,
      {}
    );
  }

  getCurrentAnimationSession(animationSessionToken: string): Observable<ApiEnvelope<AnimationSessionResponse>> {
    return this.http.get<ApiEnvelope<AnimationSessionResponse>>(`${this.studentBase}/animation-sessions/current`, {
      headers: new HttpHeaders({ [ANIMATION_SESSION_HEADER]: animationSessionToken }),
    });
  }

  recordAnimationActivity(
    animationSessionToken: string,
    activityType: MeaningfulActivityType
  ): Observable<ApiEnvelope<AnimationSessionResponse>> {
    return this.http.post<ApiEnvelope<AnimationSessionResponse>>(
      `${this.studentBase}/animation-sessions/activity`,
      { activityType },
      { headers: new HttpHeaders({ [ANIMATION_SESSION_HEADER]: animationSessionToken }) }
    );
  }

  reauthenticateAnimationSession(
    animationSessionToken: string,
    password: string
  ): Observable<ApiEnvelope<AnimationSessionResponse>> {
    return this.http.post<ApiEnvelope<AnimationSessionResponse>>(
      `${this.studentBase}/animation-sessions/reauthenticate`,
      { password },
      { headers: new HttpHeaders({ [ANIMATION_SESSION_HEADER]: animationSessionToken }) }
    );
  }

  closeAnimationSession(animationSessionToken: string): Observable<ApiEnvelope<void>> {
    return this.http.delete<ApiEnvelope<void>>(`${this.studentBase}/animation-sessions/current`, {
      headers: new HttpHeaders({ [ANIMATION_SESSION_HEADER]: animationSessionToken }),
    });
  }

  // ─── Error Helpers ─────────────────────────────────────────────────────────

  parseError(err: unknown, fallback = 'Request failed.'): ParsedApiError {
    const httpErr = err as {
      status?: number;
      error?: { message?: string; errorCode?: string; code?: string; error?: string };
      message?: string;
    };
    const status = typeof httpErr?.status === 'number' ? httpErr.status : 0;
    const body = httpErr?.error;
    const errorCode = body?.errorCode ?? body?.code ?? null;
    if (status === 0 || status >= 500) {
      const safeStorageMsg =
        (errorCode === 'STORAGE_UNAVAILABLE' || errorCode === 'STORAGE_SERVICE_ERROR') &&
        typeof body?.message === 'string' &&
        body.message.trim()
          ? body.message.trim()
          : 'Server temporarily unavailable. Please try again in a moment.';
      return {
        status,
        errorCode,
        message: safeStorageMsg,
      };
    }
    const rawMsg =
      (typeof body?.message === 'string' && body.message.trim()) ||
      (typeof httpErr?.message === 'string' && httpErr.message.trim()) ||
      fallback;
    return { status, errorCode, message: rawMsg };
  }
}
