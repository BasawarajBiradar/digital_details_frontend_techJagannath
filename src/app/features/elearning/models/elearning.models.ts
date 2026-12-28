export interface ElearningPageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface CategoryResponse {
  id: number;
  code: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface CategoryRequest {
  code: string;
  name: string;
  description?: string | null;
  displayOrder: number;
}

export interface BoardResponse {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export interface BoardRequest {
  code: string;
  name: string;
}

export interface AcademicYearResponse {
  id: number;
  yearCode: string;
  displayName: string;
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
  isCurrent: boolean;
}

export interface AcademicYearRequest {
  yearCode: string;
  displayName: string;
  startDate?: string | null;
  endDate?: string | null;
  isCurrent?: boolean;
}

export interface ClassLevelResponse {
  id: number;
  code: string;
  name: string;
  gradeOrder: number;
  classAliases: string;
  isActive: boolean;
}

export interface ClassLevelRequest {
  code: string;
  name: string;
  gradeOrder: number;
  classAliases: string;
}

export interface ProgrammeResponse {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export interface ProgrammeRequest {
  code: string;
  name: string;
}

export interface LearningOptionResponse {
  id: number;
  code: string;
  name: string;
  requiresVideoSession: boolean;
  displayOrder: number;
  isActive: boolean;
}

export interface LearningOptionRequest {
  code: string;
  name: string;
  requiresVideoSession: boolean;
  displayOrder: number;
}

export interface SubjectMasterResponse {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export interface SubjectMasterRequest {
  code: string;
  name: string;
}

export interface CurriculumMappingResponse {
  id: number;
  academicYearId: number;
  academicYearCode: string;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  boardId: number | null;
  boardCode: string | null;
  boardName: string | null;
  classLevelId: number;
  classLevelCode: string;
  classLevelName: string;
  programmeId: number | null;
  programmeCode: string | null;
  programmeName: string | null;
  pathwayCode: string;
  pathwayName: string;
  isActive: boolean;
}

export interface CurriculumMappingRequest {
  academicYearId: number;
  categoryId: number;
  boardId?: number | null;
  classLevelId: number;
  programmeId?: number | null;
  pathwayCode: string;
  pathwayName: string;
}

export interface MappingSubjectResponse {
  id: number;
  mappingId: number;
  subjectId: number;
  subjectCode: string;
  subjectName: string;
  displayOrder: number;
  isActive: boolean;
  enabledOptions: LearningOptionResponse[];
}

export interface MappingSubjectRequest {
  subjectId: number;
  displayOrder: number;
  learningOptionIds?: number[];
}

export interface ChapterResponse {
  id: number;
  mappingId: number;
  mappingSubjectId: number;
  chapterNumber: number;
  title: string;
  description: string | null;
  status: string;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ChapterRequest {
  mappingId: number;
  mappingSubjectId: number;
  chapterNumber: number;
  title: string;
  description?: string | null;
}

export interface TopicResponse {
  id: number;
  chapterId: number;
  mappingId: number;
  topicNumber: number;
  title: string;
  description: string | null;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface TopicRequest {
  chapterId: number;
  topicNumber: number;
  title: string;
  description?: string | null;
}

export interface AuditLogResponse {
  id: number;
  actorUserId: number | null;
  schoolId: number | null;
  actionType: string;
  entityType: string;
  entityId: number | null;
  details: string | null;
  createdAt: string;
}

export interface SchoolListItemResponse {
  schoolId: number;
  schoolName: string;
  emailId: string | null;
  configured: boolean;
  boardCode: string | null;
  academicYearCode: string | null;
  readinessStatus: string;
}

export interface SchoolConfigResponse {
  configId: number | null;
  schoolId: number;
  schoolName: string;
  boardId: number | null;
  boardCode: string | null;
  boardName: string | null;
  academicYearId: number | null;
  academicYearCode: string | null;
  enabledPathwayCodes: string[];
  enabledPathways: CurriculumMappingResponse[];
  isActive: boolean;
  readinessStatus: string;
  missingRequirements: string[];
  updatedAt: string | null;
}

export interface ConfigureSchoolRequest {
  boardId?: number | null;
  academicYearId: number;
  enabledPathwayCodes: string[];
  isActive: boolean;
}

export type OverrideType = 'GRANT_EXTRA_PATHWAY' | 'CLASS_CORRECTION';

export interface StudentOverrideResponse {
  id: number;
  studentUserId: number;
  studentName: string | null;
  schoolId: number;
  mappingId: number;
  pathwayCode: string;
  pathwayName: string;
  overrideType: OverrideType | string;
  reason: string;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface CreateStudentOverrideRequest {
  studentUserId: number;
  mappingId: number;
  overrideType: OverrideType;
  reason: string;
  expiresAt?: string | null;
}

export interface SchoolAdminOverviewResponse {
  schoolId: number;
  schoolName: string;
  boardCode: string | null;
  boardName: string | null;
  academicYearCode: string | null;
  configActive: boolean;
  readinessStatus: string;
  enabledPathways: CurriculumMappingResponse[];
  totalStudents: number;
  resolvedStudents: number;
  unresolvedStudents: number;
}

export interface StudentPathwaySummary {
  mappingId: number;
  pathwayCode: string;
  pathwayName: string;
  categoryCode: string;
  categoryName: string;
  programmeCode: string | null;
  programmeName: string | null;
  accessSource: string;
}

export interface StudentAcademicProfileResponse {
  schoolId: number;
  schoolName: string;
  rawClassLevel: string | null;
  division: string | null;
  resolvedClassCode: string | null;
  resolvedClassName: string | null;
  boardCode: string | null;
  boardName: string | null;
  academicYearCode: string | null;
  eligiblePathways: StudentPathwaySummary[];
}

export interface StudentSubjectResponse {
  mappingSubjectId: number;
  mappingId: number;
  subjectId: number;
  subjectCode: string;
  subjectName: string;
  displayOrder: number;
  enabledOptions: LearningOptionResponse[];
}

export interface StudentTopicResponse {
  id: number;
  chapterId: number;
  topicNumber: number;
  title: string;
  description: string | null;
}

export interface StudentChapterResponse {
  id: number;
  mappingId: number;
  mappingSubjectId: number;
  chapterNumber: number;
  title: string;
  description: string | null;
  topics: StudentTopicResponse[];
}

export interface StudentResourceResponse {
  id: number;
  mappingId: number;
  chapterId: number;
  topicId: number | null;
  topicTitle: string | null;
  learningOptionCode: string;
  learningOptionName: string;
  requiresVideoSession: boolean;
  title: string;
  description: string | null;
  publishedAt: string | null;
  originalFilename: string | null;
  mimeType: string | null;
  optimizedBytes: number | null;
  readabilityWarning: boolean | null;
}

export interface UploadInitRequest {
  resourceId?: number | null;
  mappingId: number;
  chapterId: number;
  topicId?: number | null;
  learningOptionId: number;
  title: string;
  description?: string | null;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  requestedProfile?: string | null;
  denseEducationalContent?: boolean;
}

export interface UploadInitResponse {
  resourceId: number;
  resourceFileId: number;
  versionNumber: number;
  uploadUrl: string;
  uploadUrlExpiresAt: string;
  maxAllowedBytes: number;
  selectedProfile: string;
  maxVideoHeight: number | null;
  readabilityWarning: boolean;
  warningMessage: string | null;
}

export interface ProcessingJobStatusResponse {
  jobId: number | null;
  resourceFileId: number;
  resourceId: number;
  jobType: string | null;
  status: string;
  fileProcessingStatus: string;
  attemptCount: number | null;
  isValidated: boolean;
  isCurrent: boolean;
  originalBytes: number | null;
  optimizedBytes: number | null;
  compressionRatio: number | null;
  maxVideoHeight: number | null;
  readabilityWarning: boolean | null;
  sanitizedErrorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  processingDurationMs: number | null;
}

export interface AdminResourceFileSummary {
  id: number;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  originalBytes: number;
  optimizedBytes: number | null;
  compressionRatio: number | null;
  maxVideoHeight: number | null;
  readabilityWarning: boolean;
  processingStatus: string;
  isValidated: boolean;
  isCurrent: boolean;
  hasPreviewAsset: boolean;
  latestJob: ProcessingJobStatusResponse | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminResourceResponse {
  id: number;
  mappingId: number;
  chapterId: number;
  topicId: number | null;
  topicTitle: string | null;
  learningOptionCode: string;
  learningOptionName: string;
  requiresVideoSession: boolean;
  title: string;
  description: string | null;
  status: string;
  activeFileId: number | null;
  publishedAt: string | null;
  files: AdminResourceFileSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface SignedMediaUrlResponse {
  resourceId: number;
  resourceFileId: number;
  deliveryUrl: string;
  deliveryProvider: string;
  assetKind: string;
  mimeType: string;
  requiresVideoSession: boolean;
  readabilityWarning: boolean | null;
  urlExpiresAt: string;
}

export interface AnimationSessionResponse {
  animationSessionToken: string | null;
  resourceId: number;
  status: string;
  startedAt: string;
  lastMeaningfulActivityAt: string;
  warningAt: string;
  expiresAt: string;
  idleTimeoutSeconds: number;
  warningLeadSeconds: number;
  remainingSeconds: number;
}

export type MeaningfulActivityType =
  | 'USER_CLICK'
  | 'SEEK_SCRUB'
  | 'PAUSE_RESUME'
  | 'CHAPTER_SWITCH'
  | 'CONTINUE_SESSION'
  | 'PLAYBACK_INTERACTION';

export interface ParsedApiError {
  status: number;
  errorCode: string | null;
  message: string;
}
