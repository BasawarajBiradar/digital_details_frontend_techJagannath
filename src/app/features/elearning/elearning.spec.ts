import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { routes } from '../../app.routes';
import { roleGuard } from '@core/guards/role.guard';
import { authInterceptor } from '@core/interceptors/auth.interceptor';
import { ProfileApiService } from '@core/services/profile-api';
import { ElearningApiService, ANIMATION_SESSION_HEADER } from './services/elearning-api.service';
import { AnimationSessionService } from './services/animation-session.service';
import { SchoolAdminElearningComponent } from './school-admin-elearning/school-admin-elearning';
import { StudentElearningComponent } from './student-elearning/student-elearning';
import { AdminResourcesPanelComponent } from './admin-elearning/admin-resources-panel';
import { HeaderComponent } from '../../shared/components/header/header';
import { environment } from '@env/environment';
import { vi } from 'vitest';

function createFakeJwt(expOffsetSeconds = 3600): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'testuser', exp: Math.floor(Date.now() / 1000) + expOffsetSeconds }));
  return `${header}.${payload}.sig`;
}

describe('Phase 3.4 TAPAXE E-Learning Frontend', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let profileApi: ProfileApiService;
  let api: ElearningApiService;
  let animSession: AnimationSessionService;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    profileApi = TestBed.inject(ProfileApiService);
    api = TestBed.inject(ElearningApiService);
    animSession = TestBed.inject(AnimationSessionService);
  });

  afterEach(() => {
    animSession.clearMemoryState();
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('registers student/elearning before student/:uid and enforces role isolation on all 3 E-Learning routes', () => {
    const studentElearningIdx = routes.findIndex(r => r.path === 'student/elearning');
    const studentUidIdx = routes.findIndex(r => r.path === 'student/:uid');
    expect(studentElearningIdx).toBeGreaterThan(-1);
    expect(studentUidIdx).toBeGreaterThan(-1);
    expect(studentElearningIdx).toBeLessThan(studentUidIdx);

    const checkRoute = (path: string, allowedRole: string) => {
      const route = routes.find(r => r.path === path);
      expect(route).toBeDefined();

      const snap = { data: route?.data } as unknown as ActivatedRouteSnapshot;
      const state = { url: `/${path}` } as RouterStateSnapshot;

      for (const role of ['tapex admin', 'school admin', 'student', 'teacher', 'driver']) {
        localStorage.setItem('token', createFakeJwt());
        localStorage.setItem('role', role);
        profileApi.notifySessionUpdated();
        const result = TestBed.runInInjectionContext(() => roleGuard(snap, state));
        if (role === allowedRole) {
          expect(result).toBe(true);
        } else {
          expect(result).not.toBe(true);
        }
      }
    };

    checkRoute('tapaxe-admin/elearning', 'tapex admin');
    checkRoute('school-admin/elearning', 'school admin');
    checkRoute('student/elearning', 'student');
  });

  it('stores animation session token in memory only, alerts at 23-min warning, blocks passive updates, and re-authenticates without breaking portal JWT', async () => {
    const portalJwt = createFakeJwt(3600);
    localStorage.setItem('token', portalJwt);
    localStorage.setItem('role', 'student');
    profileApi.notifySessionUpdated();

    const startPromise = animSession.startSession(42);
    const startReq = httpMock.expectOne(`${environment.apiUrl}/api/student/elearning/resources/42/animation-session`);
    expect(startReq.request.method).toBe('POST');
    expect(startReq.request.headers.get('Authorization')).toBe(`Bearer ${portalJwt}`);
    startReq.flush({
      success: true,
      message: 'started',
      data: {
        animationSessionToken: 'secret-anim-token-in-mem',
        resourceId: 42,
        status: 'ACTIVE',
        startedAt: '2026-12-16T10:00:00',
        lastMeaningfulActivityAt: '2026-12-16T10:00:00',
        warningAt: '2026-12-16T10:23:00',
        expiresAt: '2026-12-16T10:25:00',
        idleTimeoutSeconds: 1500,
        warningLeadSeconds: 120,
        remainingSeconds: 115,
      },
    });

    await startPromise;
    expect(animSession.getToken()).toBe('secret-anim-token-in-mem');
    expect(animSession.uiStatus()).toBe('WARNING');
    expect(JSON.stringify(localStorage)).not.toContain('secret-anim-token-in-mem');
    expect(JSON.stringify(sessionStorage)).not.toContain('secret-anim-token-in-mem');

    // Passive video timeupdate on StudentElearningComponent must NEVER call /animation-sessions/activity
    const fixture: ComponentFixture<StudentElearningComponent> = TestBed.createComponent(StudentElearningComponent);
    const comp = fixture.componentInstance;
    comp.onPassiveTimeUpdate({ target: { currentTime: 18, duration: 120, pause: vi.fn() } } as unknown as Event);
    httpMock.expectNone(`${environment.apiUrl}/api/student/elearning/animation-sessions/activity`);

    // Meaningful interaction continues session cleanly
    const contPromise = animSession.continueSession();
    const actReq = httpMock.expectOne(`${environment.apiUrl}/api/student/elearning/animation-sessions/activity`);
    expect(actReq.request.headers.get(ANIMATION_SESSION_HEADER)).toBe('secret-anim-token-in-mem');
    expect(actReq.request.body).toEqual({ activityType: 'CONTINUE_SESSION' });
    actReq.flush({
      success: true,
      message: 'ok',
      data: {
        animationSessionToken: 'secret-anim-token-in-mem',
        resourceId: 42,
        status: 'ACTIVE',
        startedAt: '2026-12-16T10:00:00',
        lastMeaningfulActivityAt: '2026-12-16T10:23:10',
        warningAt: '2026-12-16T10:46:10',
        expiresAt: '2026-12-16T10:48:10',
        idleTimeoutSeconds: 1500,
        warningLeadSeconds: 120,
        remainingSeconds: 1500,
      },
    });
    await contPromise;
    expect(animSession.uiStatus()).toBe('ACTIVE');

    // Simulated 401 ANIMATION_SESSION_EXPIRED marks animation EXPIRED while leaving portal JWT intact
    const handled = animSession.handlePotentialAnimationExpiryError({
      status: 401,
      error: { errorCode: 'ANIMATION_SESSION_EXPIRED', message: 'Animation session expired after 25 minutes' },
    });
    expect(handled).toBe(true);
    expect(animSession.isExpired()).toBe(true);
    expect(profileApi.isAuthenticated()).toBe(true);
    expect(localStorage.getItem('token')).toBe(portalJwt);

    // Password re-authentication restores ACTIVE state
    const reauthPromise = animSession.reauthenticate('student@2012-04-01');
    const reauthReq = httpMock.expectOne(`${environment.apiUrl}/api/student/elearning/animation-sessions/reauthenticate`);
    expect(reauthReq.request.headers.get(ANIMATION_SESSION_HEADER)).toBe('secret-anim-token-in-mem');
    expect(reauthReq.request.body).toEqual({ password: 'student@2012-04-01' });
    reauthReq.flush({
      success: true,
      message: 'reauthenticated',
      data: {
        animationSessionToken: 'rotated-anim-token-2',
        resourceId: 42,
        status: 'ACTIVE',
        startedAt: '2026-12-16T10:00:00',
        lastMeaningfulActivityAt: '2026-12-16T10:26:00',
        warningAt: '2026-12-16T10:49:00',
        expiresAt: '2026-12-16T10:51:00',
        idleTimeoutSeconds: 1500,
        warningLeadSeconds: 120,
        remainingSeconds: 1500,
      },
    });
    await reauthPromise;
    expect(animSession.getToken()).toBe('rotated-anim-token-2');
    expect(animSession.uiStatus()).toBe('ACTIVE');

    // Portal logout triggers DELETE /animation-sessions/current (scheduled via microtask in ProfileApiService)
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const logoutPromise = profileApi.logout();
    await Promise.resolve();
    await Promise.resolve();
    const closeReq = httpMock.expectOne(`${environment.apiUrl}/api/student/elearning/animation-sessions/current`);
    expect(closeReq.request.method).toBe('DELETE');
    expect(closeReq.request.headers.get(ANIMATION_SESSION_HEADER)).toBe('rotated-anim-token-2');
    closeReq.flush({ success: true, message: 'closed', data: null });
    await logoutPromise;

    expect(animSession.getToken()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login'], { replaceUrl: true });
    fixture.destroy();
  });

  it('sends presigned S3 PUT cleanly via XMLHttpRequest without Bearer header and matches Content-Type', async () => {
    const sentHeaders: Record<string, string> = {};
    let openedMethod = '';
    let openedUrl = '';
    let sentBody: unknown = null;

    class MockXhr {
      upload: { onprogress?: (e: ProgressEvent) => void } = {};
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      status = 200;

      open(method: string, url: string) {
        openedMethod = method;
        openedUrl = url;
      }
      setRequestHeader(k: string, v: string) {
        sentHeaders[k] = v;
      }
      send(body: unknown) {
        sentBody = body;
        this.upload.onprogress?.({ lengthComputable: true, loaded: 10, total: 10 } as ProgressEvent);
        this.onload?.();
      }
      abort() {
        this.onabort?.();
      }
    }

    vi.stubGlobal('XMLHttpRequest', MockXhr as unknown as typeof XMLHttpRequest);
    const file = new File(['hello-pdf'], 'notes.pdf', { type: 'application/pdf' });
    const progressCalls: number[] = [];

    await api.uploadFileToPresignedUrl(
      'https://s3.local/bucket/raw/notes.pdf?X-Amz-Signature=abc',
      file,
      'application/pdf',
      p => progressCalls.push(p)
    );

    expect(openedMethod).toBe('PUT');
    expect(openedUrl).toContain('X-Amz-Signature=abc');
    expect(sentHeaders['Content-Type']).toBe('application/pdf');
    expect(sentHeaders['Authorization']).toBeUndefined();
    expect(sentBody).toBe(file);
    expect(progressCalls).toContain(100);
  });

  it('renders SchoolAdminElearningComponent as strictly read-only without upload or edit controls', () => {
    localStorage.setItem('token', createFakeJwt());
    localStorage.setItem('role', 'school admin');
    profileApi.notifySessionUpdated();

    const fixture = TestBed.createComponent(SchoolAdminElearningComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne(`${environment.apiUrl}/api/school-admin/elearning/overview`);
    req.flush({
      success: true,
      message: 'ok',
      data: {
        schoolId: 1,
        schoolName: 'Saraswati English Medium School',
        boardCode: 'CBSE',
        boardName: 'CBSE',
        academicYearCode: '2025-26',
        configActive: true,
        readinessStatus: 'READY',
        enabledPathways: [],
        totalStudents: 25,
        resolvedStudents: 24,
        unresolvedStudents: 1,
      },
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Saraswati English Medium School');
    expect(text).toContain('24 / 25');
    expect(text).toContain('read-only');
    expect(text).not.toContain('Upload Resource');
  });

  it('pauses upload on STEM readabilityWarning and supports upgrading to 720p before S3 PUT', async () => {
    localStorage.setItem('token', createFakeJwt());
    localStorage.setItem('role', 'tapex admin');
    profileApi.notifySessionUpdated();

    const fixture = TestBed.createComponent(AdminResourcesPanelComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/academic-years`).flush({ success: true, message: 'ok', data: [] });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/categories`).flush({ success: true, message: 'ok', data: [] });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/boards`).flush({ success: true, message: 'ok', data: [] });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/class-levels`).flush({ success: true, message: 'ok', data: [] });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/learning-options`).flush({
      success: true,
      message: 'ok',
      data: [{ id: 2, code: 'ANIMATION', name: 'Animation', requiresVideoSession: true, displayOrder: 1, isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings?page=0&size=100&activeOnly=true`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0, last: true },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources?page=0&size=20`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, last: true },
    });
    comp.uploadStep.set(2);
    comp.selectedMappingId.set(1);
    comp.selectedChapterId.set(10);
    comp.selectedOptionId.set(2);
    comp.requestedProfile.set('ANIMATION_480P');
    comp.title.set('Physics Vector Diagram');
    comp.denseEducationalContent.set(true);
    comp.selectedFile.set(new File(['video'], 'physics.mp4', { type: 'video/mp4' }));

    comp.startUploadFlow();
    const initReq = httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources/upload-init`);
    expect(initReq.request.body.denseEducationalContent).toBe(true);
    initReq.flush({
      success: true,
      message: 'ok',
      data: {
        resourceId: 55,
        resourceFileId: 88,
        versionNumber: 1,
        uploadUrl: 'https://s3.local/raw/physics.mp4',
        uploadUrlExpiresAt: '2026-12-16T11:00:00',
        maxAllowedBytes: 100_000_000,
        selectedProfile: 'VIDEO_480P',
        maxVideoHeight: 480,
        readabilityWarning: true,
        warningMessage: 'Dense STEM content may lose clarity at 480p. Consider 720p.',
      },
    });
    fixture.detectChanges();

    expect(comp.uploadPhase()).toBe('WARNING_CONFIRM');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Upgrade to 720p');

    vi.spyOn(api, 'uploadFileToPresignedUrl').mockResolvedValue();
    comp.upgradeTo720pAndReinit();
    const reinitReq = httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources/upload-init`);
    expect(reinitReq.request.body.requestedProfile).toBe('VIDEO_720P');
    reinitReq.flush({
      success: true,
      message: 'ok',
      data: {
        resourceId: 55,
        resourceFileId: 89,
        versionNumber: 2,
        uploadUrl: 'https://s3.local/raw/physics-720.mp4',
        uploadUrlExpiresAt: '2026-12-16T11:00:00',
        maxAllowedBytes: 100_000_000,
        selectedProfile: 'VIDEO_720P',
        maxVideoHeight: 720,
        readabilityWarning: false,
        warningMessage: null,
      },
    });
    await Promise.resolve();
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resource-files/89/upload-complete`).flush({
      success: true,
      message: 'queued',
      data: {
        jobId: 10,
        resourceFileId: 89,
        resourceId: 55,
        jobType: 'VIDEO_TRANSCODE',
        status: 'QUEUED',
        fileProcessingStatus: 'QUEUED',
        attemptCount: 1,
        isValidated: false,
        isCurrent: false,
        originalBytes: 5,
        optimizedBytes: null,
        compressionRatio: null,
        maxVideoHeight: 720,
        readabilityWarning: false,
        sanitizedErrorMessage: null,
        startedAt: null,
        completedAt: null,
        processingDurationMs: null,
      },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources?page=0&size=20`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, last: true },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources/55`).flush({
      success: true,
      message: 'ok',
      data: {
        id: 55,
        mappingId: 1,
        chapterId: 10,
        topicId: null,
        topicTitle: null,
        learningOptionCode: 'ANIMATION',
        learningOptionName: 'Animation',
        requiresVideoSession: true,
        title: 'Physics Vector Diagram',
        description: null,
        status: 'DRAFT',
        activeFileId: null,
        publishedAt: null,
        files: [],
        createdAt: '2026-12-16T10:00:00',
        updatedAt: '2026-12-16T10:00:00',
      },
    });
    expect(comp.uploadStep()).toBe(3);
    fixture.destroy();
  });

  it('keeps HeaderComponent Sign Out visible on /student/elearning', async () => {
    localStorage.setItem('token', createFakeJwt());
    localStorage.setItem('role', 'student');
    profileApi.notifySessionUpdated();
    vi.spyOn(router, 'navigateByUrl');
    await router.navigate(['/student/elearning']);

    const fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.showSignOut()).toBe(true);
    fixture.destroy();
  });

  it('maps student curriculum failures to safe user-friendly messages and allows retry without losing session', () => {
    const portalJwt = createFakeJwt(3600);
    localStorage.setItem('token', portalJwt);
    localStorage.setItem('role', 'student');
    profileApi.notifySessionUpdated();

    const fixture = TestBed.createComponent(StudentElearningComponent);
    fixture.detectChanges();

    const failReq = httpMock.expectOne(`${environment.apiUrl}/api/student/elearning/profile`);
    failReq.flush(
      { success: false, message: 'Academic mapping missing internal trace', code: 'ELEARNING_SCHOOL_NOT_ENABLED' },
      { status: 403, statusText: 'Forbidden' }
    );
    fixture.detectChanges();

    const errText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(errText).toContain('School E-Learning is not enabled');
    expect(errText).toContain('E-Learning'); // Permanent DashboardFooter visible
    expect(profileApi.isAuthenticated()).toBe(true);

    // Retry reloads cleanly without requiring logout/re-login
    const retryBtn = (fixture.nativeElement as HTMLElement).querySelector('button.el-btn--secondary') as HTMLButtonElement;
    retryBtn.click();
    const retryReq = httpMock.expectOne(`${environment.apiUrl}/api/student/elearning/profile`);
    retryReq.flush({
      success: true,
      message: 'Success',
      data: {
        schoolId: 1,
        schoolName: 'Saraswati English Medium School',
        rawClassLevel: '10',
        division: 'A',
        resolvedClassCode: 'CLASS_10',
        resolvedClassName: 'Class 10',
        boardCode: 'CBSE',
        boardName: 'CBSE',
        academicYearCode: '2025-26',
        eligiblePathways: [
          {
            mappingId: 20,
            pathwayCode: '2025-26_CBSE_CLASS_10',
            pathwayName: 'CBSE Class 10',
            categoryCode: 'SECONDARY_6_10',
            categoryName: 'Classes 6-10',
            programmeCode: null,
            programmeName: null,
            accessSource: 'AUTO_CLASS',
          },
        ],
      },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/student/elearning/pathways/20/subjects`).flush({
      success: true, message: 'Success', data: [],
    });
    fixture.detectChanges();

    const okText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(okText).toContain('Saraswati English Medium School');
    expect(okText).toContain('Learning Categories & Programmes');
    expect(okText).toContain('Explore CBSE Class 10');
    expect(okText).toContain('Kindergarten');
    expect(okText).toContain('Locked');
    expect(fixture.componentInstance.errorBanner()).toBeNull();

    // Switch into 3-column Curriculum Browser and verify 5 learning options panel renders
    fixture.componentInstance.viewMode.set('browser');
    fixture.detectChanges();
    const browserText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(browserText).toContain('Learning Options');
    expect(browserText).toContain('Animation');
    expect(browserText).toContain('Worksheet');
    fixture.destroy();
  });

  it('resolves CBSE Class 10, State Board Class 10, IIT Foundation, Olympiad and boardless PUC Science cascades and validates all 5 content types', () => {
    localStorage.setItem('token', createFakeJwt());
    localStorage.setItem('role', 'tapex admin');
    profileApi.notifySessionUpdated();

    const fixture = TestBed.createComponent(AdminResourcesPanelComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/academic-years`).flush({
      success: true, message: 'ok',
      data: [{ id: 1, yearCode: '2025-26', displayName: 'AY 2025-26', startDate: null, endDate: null, isActive: true, isCurrent: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/categories`).flush({
      success: true, message: 'ok',
      data: [
        { id: 3, code: 'SECONDARY_6_10', name: 'Classes 6-10', description: null, displayOrder: 3, isActive: true },
        { id: 4, code: 'IIT_FOUNDATION', name: 'IIT Foundation', description: null, displayOrder: 4, isActive: true },
        { id: 5, code: 'OLYMPIAD', name: 'Olympiad', description: null, displayOrder: 5, isActive: true },
        { id: 6, code: 'PUC_SCIENCE', name: 'PUC Science', description: null, displayOrder: 6, isActive: true },
      ],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/boards`).flush({
      success: true, message: 'ok',
      data: [
        { id: 1, code: 'STATE_BOARD', name: 'State Board', isActive: true },
        { id: 2, code: 'CBSE', name: 'CBSE', isActive: true },
      ],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/class-levels`).flush({
      success: true, message: 'ok',
      data: [
        { id: 10, code: 'CLASS_7', name: 'Class 7', gradeOrder: 7, classAliases: '7', isActive: true },
        { id: 13, code: 'CLASS_10', name: 'Class 10', gradeOrder: 10, classAliases: '10', isActive: true },
        { id: 14, code: 'CLASS_11', name: 'Class 11', gradeOrder: 11, classAliases: '11', isActive: true },
      ],
    });
    const opts = [
      { id: 1, code: 'ANIMATION', name: 'Animation', requiresVideoSession: true, displayOrder: 1, isActive: true },
      { id: 2, code: 'NOTES', name: 'Notes', requiresVideoSession: false, displayOrder: 2, isActive: true },
      { id: 3, code: 'SOLUTIONS', name: 'Solutions', requiresVideoSession: false, displayOrder: 3, isActive: true },
      { id: 4, code: 'WORKSHEET', name: 'Worksheet', requiresVideoSession: false, displayOrder: 4, isActive: true },
      { id: 5, code: 'PPT', name: 'PPT', requiresVideoSession: false, displayOrder: 5, isActive: true },
    ];
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/learning-options`).flush({ success: true, message: 'ok', data: opts });

    const mappings = [
      { id: 40, academicYearId: 1, academicYearCode: '2025-26', categoryId: 3, categoryCode: 'SECONDARY_6_10', categoryName: 'Classes 6-10', boardId: 1, boardCode: 'STATE_BOARD', boardName: 'State Board', classLevelId: 13, classLevelCode: 'CLASS_10', classLevelName: 'Class 10', programmeId: null, programmeCode: null, programmeName: null, pathwayCode: '2025-26_STATE_BOARD_CLASS_10', pathwayName: 'State Board - Class 10', isActive: true },
      { id: 42, academicYearId: 1, academicYearCode: '2025-26', categoryId: 3, categoryCode: 'SECONDARY_6_10', categoryName: 'Classes 6-10', boardId: 2, boardCode: 'CBSE', boardName: 'CBSE', classLevelId: 13, classLevelCode: 'CLASS_10', classLevelName: 'Class 10', programmeId: null, programmeCode: null, programmeName: null, pathwayCode: '2025-26_CBSE_CLASS_10', pathwayName: 'CBSE - Class 10', isActive: true },
      { id: 43, academicYearId: 1, academicYearCode: '2025-26', categoryId: 4, categoryCode: 'IIT_FOUNDATION', categoryName: 'IIT Foundation', boardId: 2, boardCode: 'CBSE', boardName: 'CBSE', classLevelId: 13, classLevelCode: 'CLASS_10', classLevelName: 'Class 10', programmeId: 1, programmeCode: 'IIT_FOUNDATION', programmeName: 'IIT Foundation', pathwayCode: '2025-26_CBSE_CLASS_10_IIT_FOUNDATION', pathwayName: 'CBSE - Class 10 IIT Foundation', isActive: true },
      { id: 47, academicYearId: 1, academicYearCode: '2025-26', categoryId: 5, categoryCode: 'OLYMPIAD', categoryName: 'Olympiad', boardId: 2, boardCode: 'CBSE', boardName: 'CBSE', classLevelId: 10, classLevelCode: 'CLASS_7', classLevelName: 'Class 7', programmeId: 2, programmeCode: 'OLYMPIAD', programmeName: 'Olympiad', pathwayCode: '2025-26_CBSE_CLASS_7_OLYMPIAD', pathwayName: 'CBSE - Class 7 Olympiad', isActive: true },
      { id: 50, academicYearId: 1, academicYearCode: '2025-26', categoryId: 6, categoryCode: 'PUC_SCIENCE', categoryName: 'PUC Science', boardId: null, boardCode: null, boardName: null, classLevelId: 14, classLevelCode: 'CLASS_11', classLevelName: 'Class 11', programmeId: 3, programmeCode: 'PUC_SCIENCE', programmeName: 'PUC Science', pathwayCode: '2025-26_PUC_SCIENCE_CLASS_11', pathwayName: 'PUC Science - Class 11', isActive: true },
    ];
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings?page=0&size=100&activeOnly=true`).flush({
      success: true, message: 'ok', data: { items: mappings, page: 0, size: 100, totalElements: 5, totalPages: 1, last: true },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources?page=0&size=20`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, last: true },
    });
    // 1. Auto-selected AY 2025-26, test CBSE Class 10 regular -> no Programme selector
    expect(comp.selectedYearId()).toBe(1);
    comp.onCategoryChange(3);
    expect(comp.boardApplicable()).toBe(true);
    comp.onBoardChange(2);
    expect(comp.availableClasses().map(c => c.code)).toEqual(['CLASS_10']);
    comp.onClassChange(13);
    expect(comp.showConditionalProgrammeSelector()).toBe(false);
    expect(comp.selectedMappingId()).toBe(42);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings/42/subjects`).flush({
      success: true, message: 'ok',
      data: [{ id: 201, mappingId: 42, subjectId: 10, subjectCode: 'MATH', subjectName: 'Mathematics', displayOrder: 1, isActive: true, enabledOptions: opts }],
    });

    // 2. Switching Board to State Board resets class/subject and resolves mapping 40
    comp.onBoardChange(1);
    expect(comp.selectedClassLevelId()).toBeNull();
    expect(comp.selectedMappingId()).toBeNull();
    comp.onClassChange(13);
    expect(comp.selectedMappingId()).toBe(40);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings/40/subjects`).flush({ success: true, message: 'ok', data: [] });

    // 3. IIT Foundation CBSE Class 10 resolves mapping 43
    comp.onCategoryChange(4);
    expect(comp.selectedBoardId()).toBeNull();
    comp.onBoardChange(2);
    comp.onClassChange(13);
    expect(comp.selectedMappingId()).toBe(43);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings/43/subjects`).flush({ success: true, message: 'ok', data: [] });

    // 4. Olympiad CBSE shows ONLY Class 7 (not Class 10/11) and resolves mapping 47
    comp.onCategoryChange(5);
    comp.onBoardChange(2);
    expect(comp.availableClasses().map(c => c.code)).toEqual(['CLASS_7']);
    comp.onClassChange(10);
    expect(comp.selectedMappingId()).toBe(47);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings/47/subjects`).flush({ success: true, message: 'ok', data: [] });

    // 5. PUC Science hides Board dropdown and resolves mapping 50 -> Subject -> Chapter -> Topic -> Step 2 all 5 types
    comp.onCategoryChange(6);
    expect(comp.boardApplicable()).toBe(false);
    expect(comp.availableClasses().map(c => c.code)).toEqual(['CLASS_11']);
    comp.onClassChange(14);
    expect(comp.selectedMappingId()).toBe(50);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings/50/subjects`).flush({
      success: true, message: 'ok',
      data: [{ id: 301, mappingId: 50, subjectId: 12, subjectCode: 'PHY', subjectName: 'Physics', displayOrder: 1, isActive: true, enabledOptions: opts }],
    });
    comp.onSubjectChange(301);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/chapters?page=0&size=100&mappingId=50&mappingSubjectId=301`).flush({
      success: true, message: 'ok',
      data: { items: [{ id: 501, mappingId: 50, mappingSubjectId: 301, chapterNumber: 1, title: 'Laws of Motion', description: null, status: 'DRAFT', isActive: true, createdAt: null, updatedAt: null }], page: 0, size: 100, totalElements: 1, totalPages: 1, last: true },
    });
    comp.onChapterChange(501);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/topics?page=0&size=100&chapterId=501`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0, last: true },
    });
    expect(comp.step1Valid()).toBe(true);

    // Step 2: test file format rules across Animation, Notes/Solutions/Worksheet, PPT
    comp.uploadStep.set(2);
    for (const rule of comp.contentTypeRules) {
      comp.selectContentTypeCard(rule);
      expect(comp.selectedContentRule()?.code).toBe(rule.code);
    }
    comp.selectContentTypeCard(comp.contentTypeRules.find(r => r.code === 'PPT')!);
    comp.selectedFile.set(new File(['bad'], 'not-slides.pdf', { type: 'application/pdf' }));
    comp.title.set('Bad File');
    comp.startUploadFlow();
    expect(comp.pipelineError()).toContain('PPT or PPTX');

    fixture.destroy();
  });

  it('surfaces STORAGE_UNAVAILABLE stage error on upload-init failure and preserves file/curriculum for retry', async () => {
    const fixture = TestBed.createComponent(AdminResourcesPanelComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/academic-years`).flush({
      success: true, message: 'ok',
      data: [{ id: 1, yearCode: '2025-26', displayName: 'AY 2025-26', startDate: null, endDate: null, isActive: true, isCurrent: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/categories`).flush({
      success: true, message: 'ok',
      data: [{ id: 3, code: 'REGULAR', name: 'Regular', description: null, displayOrder: 3, isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/boards`).flush({
      success: true, message: 'ok',
      data: [{ id: 2, code: 'CBSE', name: 'CBSE', isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/class-levels`).flush({
      success: true, message: 'ok',
      data: [{ id: 9, code: 'CLASS_6', name: 'Class 6', gradeOrder: 6, classAliases: '6', isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/learning-options`).flush({
      success: true, message: 'ok',
      data: [{ id: 1, code: 'ANIMATION', name: 'Animation', requiresVideoSession: true, displayOrder: 1, isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings?page=0&size=100&activeOnly=true`).flush({
      success: true, message: 'ok',
      data: {
        items: [
          { id: 26, academicYearId: 1, academicYearCode: '2025-26', categoryId: 3, categoryCode: 'REGULAR', categoryName: 'Regular', boardId: 2, boardCode: 'CBSE', boardName: 'CBSE', classLevelId: 9, classLevelCode: 'CLASS_6', classLevelName: 'Class 6', programmeId: null, programmeCode: null, programmeName: null, pathwayCode: '2025-26_CBSE_CLASS_6', pathwayName: 'CBSE - Class 6', isActive: true },
        ],
        page: 0, size: 100, totalElements: 1, totalPages: 1, last: true,
      },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources?page=0&size=20`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, last: true },
    });
    comp.onCategoryChange(3);
    comp.onBoardChange(2);
    comp.onClassChange(9);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings/26/subjects`).flush({
      success: true, message: 'ok',
      data: [{ id: 120, mappingId: 26, subjectId: 9, subjectCode: 'MATHS', subjectName: 'Maths', displayOrder: 2, isActive: true, enabledOptions: [] }],
    });
    comp.onSubjectChange(120);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/chapters?page=0&size=100&mappingId=26&mappingSubjectId=120`).flush({
      success: true, message: 'ok',
      data: { items: [{ id: 16, mappingId: 26, mappingSubjectId: 120, chapterNumber: 1, title: 'Patterns in Mathematics', description: null, status: 'DRAFT', isActive: true, createdAt: null, updatedAt: null }], page: 0, size: 100, totalElements: 1, totalPages: 1, last: true },
    });
    comp.onChapterChange(16);
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/topics?page=0&size=100&chapterId=16`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0, last: true },
    });

    const videoFile = new File([new Uint8Array(64)], 'Class6_Maths_Ch1_Patterns_Full.mp4', { type: 'video/mp4' });
    comp.selectContentTypeCard(comp.contentTypeRules[0]);
    comp.selectedFile.set(videoFile);
    comp.title.set('Patterns in Mathematics');
    comp.uploadStep.set(3);
    comp.startUploadFlow();

    const initReq = httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources/upload-init`);
    initReq.flush(
      { success: false, message: 'Storage upload service is temporarily unavailable: credentials not configured', code: 'STORAGE_UNAVAILABLE' },
      { status: 503, statusText: 'Service Unavailable' },
    );

    await Promise.resolve();
    expect(comp.uploadPhase()).toBe('ERROR');
    expect(comp.failedStage()).toBe('INIT');
    expect(comp.pipelineError()).toContain('Upload initialization failed');
    expect(comp.pipelineError()).toContain('credentials not configured');
    expect(comp.selectedFile()?.name).toBe('Class6_Maths_Ch1_Patterns_Full.mp4');
    expect(comp.selectedChapterId()).toBe(16);

    // Retry reuses existing selections and succeeds cleanly through S3 PUT + upload-complete
    vi.spyOn(api, 'uploadFileToPresignedUrl').mockResolvedValue();
    comp.retryFailedStage();
    const retryInit = httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources/upload-init`);
    expect(retryInit.request.body.resourceId).toBeNull();
    retryInit.flush({
      success: true, message: 'ok',
      data: {
        resourceId: 501,
        resourceFileId: 901,
        versionNumber: 1,
        uploadUrl: 'http://127.0.0.1:19000/tapaxe-local-elearning/elearning/raw/res-501/v1/patterns.mp4',
        uploadUrlExpiresAt: '2026-12-16T16:00:00',
        maxAllowedBytes: 314572800,
        selectedProfile: 'ANIMATION_480P',
        maxVideoHeight: 480,
        readabilityWarning: false,
        warningMessage: null,
      },
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(comp.targetResourceId()).toBe(501);
    expect(comp.s3PutSucceeded()).toBe(true);

    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resource-files/901/upload-complete`).flush({
      success: true, message: 'ok',
      data: { jobId: 77, resourceFileId: 901, resourceId: 501, jobType: 'ANIMATION_480P', status: 'COMPLETED', fileProcessingStatus: 'COMPLETED', attemptCount: 1, isValidated: true, isCurrent: true, originalBytes: 64, optimizedBytes: 40, compressionRatio: 37.5, maxVideoHeight: 480, readabilityWarning: false, sanitizedErrorMessage: null, startedAt: null, completedAt: null, processingDurationMs: 120 },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources?page=0&size=20`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, last: true },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources/501`).flush({
      success: true, message: 'ok',
      data: { id: 501, mappingId: 26, pathwayCode: '2025-26_CBSE_CLASS_6', chapterId: 16, topicId: null, learningOptionId: 1, learningOptionCode: 'ANIMATION', learningOptionName: 'Animation', title: 'Patterns in Mathematics', description: null, resourceType: 'VIDEO', status: 'DRAFT', requiresVideoSession: true, isActive: true, publishedAt: null, files: [] },
    });

    expect(comp.uploadPhase()).toBe('POLLING');
    expect(comp.failedStage()).toBeNull();
    expect(comp.pipelineError()).toBeNull();
    fixture.destroy();
  });

  it('displays actual filename/size/status in Manage Content and enables Publish only when COMPLETED and validated', () => {
    const fixture = TestBed.createComponent(AdminResourcesPanelComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/academic-years`).flush({
      success: true, message: 'ok', data: [{ id: 1, yearCode: '2025-26', displayName: 'AY 2025-26', startDate: null, endDate: null, isActive: true, isCurrent: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/categories`).flush({
      success: true, message: 'ok', data: [{ id: 3, code: 'REGULAR', name: 'Regular', description: null, displayOrder: 3, isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/boards`).flush({
      success: true, message: 'ok', data: [{ id: 2, code: 'CBSE', name: 'CBSE', isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/class-levels`).flush({
      success: true, message: 'ok', data: [{ id: 9, code: 'CLASS_6', name: 'Class 6', gradeOrder: 6, classAliases: '6', isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/learning-options`).flush({
      success: true, message: 'ok', data: [{ id: 1, code: 'ANIMATION', name: 'Animation', requiresVideoSession: true, displayOrder: 1, isActive: true }],
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/mappings?page=0&size=100&activeOnly=true`).flush({
      success: true, message: 'ok',
      data: { items: [{ id: 26, academicYearId: 1, academicYearCode: '2025-26', categoryId: 3, categoryCode: 'REGULAR', categoryName: 'Regular', boardId: 2, boardCode: 'CBSE', boardName: 'CBSE', classLevelId: 9, classLevelCode: 'CLASS_6', classLevelName: 'Class 6', programmeId: null, programmeCode: null, programmeName: null, pathwayCode: '2025-26_CBSE_CLASS_6', pathwayName: 'CBSE - Class 6', isActive: true }], page: 0, size: 100, totalElements: 1, totalPages: 1, last: true },
    });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources?page=0&size=20`).flush({
      success: true, message: 'ok',
      data: {
        items: [
          {
            id: 36,
            mappingId: 26,
            pathwayCode: '2025-26_CBSE_CLASS_6',
            chapterId: 13,
            topicId: null,
            topicTitle: null,
            learningOptionId: 1,
            learningOptionCode: 'ANIMATION',
            learningOptionName: 'Animation',
            title: 'Class6_Maths_Ch1_Patterns_Full',
            description: null,
            resourceType: 'VIDEO',
            status: 'DRAFT',
            activeFileId: null,
            requiresVideoSession: true,
            isActive: true,
            publishedAt: null,
            files: [
              { id: 37, versionNumber: 2, originalFilename: 'Class6_Maths_Ch1_Patterns_Full.mp4', mimeType: 'video/mp4', originalBytes: 78185047, optimizedBytes: null, compressionRatio: null, maxVideoHeight: 720, readabilityWarning: true, processingStatus: 'VALIDATING', isValidated: false, isCurrent: false, hasPreviewAsset: false, latestJob: null, createdAt: null, updatedAt: null },
            ],
          },
          {
            id: 37,
            mappingId: 26,
            pathwayCode: '2025-26_CBSE_CLASS_6',
            chapterId: 13,
            topicId: null,
            topicTitle: null,
            learningOptionId: 1,
            learningOptionCode: 'ANIMATION',
            learningOptionName: 'Animation',
            title: 'Validated Ready Video',
            description: null,
            resourceType: 'VIDEO',
            status: 'DRAFT',
            activeFileId: null,
            requiresVideoSession: true,
            isActive: true,
            publishedAt: null,
            files: [
              { id: 38, versionNumber: 1, originalFilename: 'Ready_Lesson.mp4', mimeType: 'video/mp4', originalBytes: 78185047, optimizedBytes: 31183563, compressionRatio: 39.88, maxVideoHeight: 480, readabilityWarning: false, processingStatus: 'COMPLETED', isValidated: true, isCurrent: false, hasPreviewAsset: false, latestJob: null, createdAt: null, updatedAt: null },
            ],
          },
        ],
        page: 0, size: 20, totalElements: 2, totalPages: 1, last: true,
      },
    });

    comp.subMode.set('manage');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('Class6_Maths_Ch1_Patterns_Full.mp4');
    expect(text).toContain('74.56 MB (processing)');
    expect(text).toContain('v2 · VALIDATING');
    expect(text).toContain('Ready_Lesson.mp4');
    expect(text).toContain('74.56 MB -> 29.74 MB');
    expect(text).toContain('v1 · COMPLETED');
    expect(text).not.toContain('No file');

    const publishButtons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr button'))
      .filter(b => b.textContent?.trim() === 'Publish') as HTMLButtonElement[];
    expect(publishButtons.length).toBe(2);
    expect(publishButtons[0].disabled).toBe(false);
    expect(publishButtons[1].disabled).toBe(true);

    publishButtons[0].click();
    const pubReq = httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources/37/publish`);
    expect(pubReq.request.body).toEqual({ published: true, resourceFileId: 38 });
    pubReq.flush({ success: true, message: 'ok', data: { id: 37, mappingId: 26, chapterId: 13, topicId: null, learningOptionCode: 'ANIMATION', learningOptionName: 'Animation', requiresVideoSession: true, title: 'Validated Ready Video', description: null, status: 'PUBLISHED', activeFileId: 38, publishedAt: null, files: [] } });
    httpMock.expectOne(`${environment.apiUrl}/api/tapaxe-admin/elearning/resources?page=0&size=20`).flush({
      success: true, message: 'ok', data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, last: true },
    });
    fixture.destroy();
  });
});
