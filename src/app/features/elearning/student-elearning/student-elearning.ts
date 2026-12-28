import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { DashboardFooter } from '../../../shared/components/dashboard-footer/dashboard-footer';
import {
  LearningOptionResponse,
  SignedMediaUrlResponse,
  StudentAcademicProfileResponse,
  StudentChapterResponse,
  StudentPathwaySummary,
  StudentResourceResponse,
  StudentSubjectResponse,
  StudentTopicResponse,
} from '../models/elearning.models';
import { ElearningApiService } from '../services/elearning-api.service';
import { AnimationSessionService } from '../services/animation-session.service';

export interface LearningCategoryShowcase {
  code: string;
  matchPrefixes: string[];
  title: string;
  tracks: string[];
  icon: string;
  accent: string;
}

export interface LearningOptionMeta {
  code: string;
  label: string;
  subtitle: string;
  icon: string;
}

const LEARNING_CATEGORIES: LearningCategoryShowcase[] = [
  {
    code: 'KINDERGARTEN',
    matchPrefixes: ['KINDERGARTEN', 'KG', 'PRE_PRIMARY'],
    title: 'Kindergarten',
    tracks: ['Nursery', 'Junior KG', 'Senior KG'],
    icon: 'child_care',
    accent: '#0ea5e9',
  },
  {
    code: 'PRIMARY_1_5',
    matchPrefixes: ['PRIMARY', 'CLASS_1_5'],
    title: 'Primary School',
    tracks: ['Classes 1–5', 'State Board', 'CBSE'],
    icon: 'auto_stories',
    accent: '#1677f8',
  },
  {
    code: 'SECONDARY_6_10',
    matchPrefixes: ['SECONDARY', 'CLASS_6_10', 'SCHOOL'],
    title: 'Secondary School',
    tracks: ['Classes 6–10', 'State Board', 'CBSE'],
    icon: 'school',
    accent: '#2563eb',
  },
  {
    code: 'IIT_FOUNDATION',
    matchPrefixes: ['IIT_FOUNDATION', 'IIT'],
    title: 'IIT Foundation',
    tracks: ['Classes 6–10'],
    icon: 'science',
    accent: '#0284c7',
  },
  {
    code: 'OLYMPIAD',
    matchPrefixes: ['OLYMPIAD'],
    title: 'Olympiad',
    tracks: ['Classes 1–5', 'Classes 6–8'],
    icon: 'emoji_events',
    accent: '#0d9488',
  },
  {
    code: 'PUC_SCIENCE',
    matchPrefixes: ['PUC'],
    title: 'PUC Science',
    tracks: ['Classes 11–12'],
    icon: 'biotech',
    accent: '#4f46e5',
  },
  {
    code: 'NEET',
    matchPrefixes: ['NEET'],
    title: 'NEET',
    tracks: ['Medical Entrance'],
    icon: 'medical_services',
    accent: '#059669',
  },
  {
    code: 'JEE',
    matchPrefixes: ['JEE'],
    title: 'JEE',
    tracks: ['Engineering Entrance'],
    icon: 'engineering',
    accent: '#1d4ed8',
  },
];

const FIVE_LEARNING_OPTIONS: LearningOptionMeta[] = [
  { code: 'ANIMATION', label: 'Animation', subtitle: 'Video lessons · 25m guard', icon: 'play_circle' },
  { code: 'NOTES', label: 'Notes', subtitle: 'PDF study material', icon: 'menu_book' },
  { code: 'SOLUTIONS', label: 'Solutions', subtitle: 'Step-by-step solutions', icon: 'fact_check' },
  { code: 'WORKSHEET', label: 'Worksheet', subtitle: 'Printable practice', icon: 'assignment' },
  { code: 'PPT', label: 'PPT', subtitle: 'Presentation preview', icon: 'slideshow' },
];

@Component({
  selector: 'app-student-elearning',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, RouterLink, DashboardFooter],
  templateUrl: './student-elearning.html',
  styleUrl: './student-elearning.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentElearningComponent implements OnInit, OnDestroy {
  private readonly api = inject(ElearningApiService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly animationSession = inject(AnimationSessionService);

  @ViewChild('animationVideo') animationVideoRef?: ElementRef<HTMLVideoElement>;

  readonly fiveOptions = FIVE_LEARNING_OPTIONS;

  readonly loadingProfile = signal(true);
  readonly loadingContent = signal(false);
  readonly loadingMedia = signal(false);
  readonly errorBanner = signal<{ code: string | null; message: string } | null>(null);
  readonly mediaError = signal<string | null>(null);

  readonly viewMode = signal<'home' | 'browser'>('home');
  readonly mobileSidebarOpen = signal(false);
  readonly searchQuery = signal('');

  readonly profile = signal<StudentAcademicProfileResponse | null>(null);
  readonly selectedPathway = signal<StudentPathwaySummary | null>(null);
  readonly subjects = signal<StudentSubjectResponse[]>([]);
  readonly selectedSubject = signal<StudentSubjectResponse | null>(null);
  readonly chapters = signal<StudentChapterResponse[]>([]);
  readonly selectedChapter = signal<StudentChapterResponse | null>(null);
  readonly topics = signal<StudentTopicResponse[]>([]);
  readonly selectedTopicId = signal<number | null>(null);
  readonly selectedOptionCode = signal<string | null>(null);
  readonly resources = signal<StudentResourceResponse[]>([]);

  readonly activeResource = signal<StudentResourceResponse | null>(null);
  readonly activeMedia = signal<SignedMediaUrlResponse | null>(null);
  readonly safeMediaUrl = signal<SafeResourceUrl | null>(null);

  // Interactive animation video playback state (explicit controls only — never passive timers)
  readonly isVideoPlaying = signal(false);
  readonly videoCurrentTime = signal(0);
  readonly videoDuration = signal(0);
  readonly reauthPassword = signal('');
  readonly reauthError = signal<string | null>(null);

  readonly enabledOptions = computed<LearningOptionResponse[]>(
    () => this.selectedSubject()?.enabledOptions ?? []
  );

  readonly enabledOptionCodes = computed(
    () => new Set(this.enabledOptions().map(o => o.code.toUpperCase()))
  );

  readonly categoryCards = computed(() => {
    const pathways = this.profile()?.eligiblePathways ?? [];
    return LEARNING_CATEGORIES.map(cat => {
      const matched = pathways.filter(pw => {
        const cCode = (pw.categoryCode || '').toUpperCase();
        const pCode = (pw.pathwayCode || '').toUpperCase();
        const progCode = (pw.programmeCode || '').toUpperCase();
        return cat.matchPrefixes.some(
          prefix => cCode.includes(prefix) || pCode.includes(prefix) || progCode.includes(prefix)
        );
      });
      return {
        ...cat,
        enrolled: matched.length > 0,
        pathways: matched,
      };
    });
  });

  readonly filteredSubjects = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.subjects();
    if (!q) return list;
    return list.filter(
      s => s.subjectName.toLowerCase().includes(q) || s.subjectCode.toLowerCase().includes(q)
    );
  });

  readonly filteredChapters = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.chapters();
    if (!q) return list;
    return list.filter(
      c =>
        c.title.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        c.topics.some(t => t.title.toLowerCase().includes(q))
    );
  });

  readonly filteredResources = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.resources();
    if (!q) return list;
    return list.filter(
      r =>
        r.title.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.topicTitle || '').toLowerCase().includes(q) ||
        r.learningOptionName.toLowerCase().includes(q)
    );
  });

  readonly formattedRemaining = computed(() => {
    const secs = this.animationSession.remainingSeconds();
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  });

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loadingProfile.set(true);
    this.errorBanner.set(null);
    this.api.getStudentProfile().subscribe({
      next: res => {
        const prof = res.data;
        this.profile.set(prof);
        this.loadingProfile.set(false);
        if (prof?.eligiblePathways?.length > 0) {
          this.selectPathway(prof.eligiblePathways[0], false);
        }
      },
      error: err => {
        const parsed = this.api.parseError(err, 'Unable to load your E-Learning academic profile.');
        this.errorBanner.set({
          code: parsed.errorCode,
          message: this.formatFriendlyCurriculumError(parsed.status, parsed.errorCode, parsed.message),
        });
        this.loadingProfile.set(false);
      },
    });
  }

  openEnrolledPathway(pathway: StudentPathwaySummary): void {
    this.viewMode.set('browser');
    if (this.selectedPathway()?.mappingId !== pathway.mappingId || this.subjects().length === 0) {
      this.selectPathway(pathway, true);
    }
  }

  selectPathway(pathway: StudentPathwaySummary, switchToBrowser = true): void {
    if (switchToBrowser) {
      this.viewMode.set('browser');
    }
    this.selectedPathway.set(pathway);
    this.selectedSubject.set(null);
    this.selectedChapter.set(null);
    this.selectedTopicId.set(null);
    this.selectedOptionCode.set(null);
    this.subjects.set([]);
    this.chapters.set([]);
    this.topics.set([]);
    this.resources.set([]);
    this.clearActiveMedia();

    this.loadingContent.set(true);
    this.api.listStudentSubjects(pathway.mappingId).subscribe({
      next: res => {
        const list = res.data ?? [];
        this.subjects.set(list);
        this.loadingContent.set(false);
        if (list.length > 0) {
          this.selectSubject(list[0]);
        }
      },
      error: err => {
        this.loadingContent.set(false);
        const parsed = this.api.parseError(err, 'Unable to load subjects for your curriculum.');
        this.errorBanner.set({
          code: parsed.errorCode,
          message: this.formatFriendlyCurriculumError(parsed.status, parsed.errorCode, parsed.message),
        });
      },
    });
  }

  selectSubject(subject: StudentSubjectResponse): void {
    this.selectedSubject.set(subject);
    this.selectedChapter.set(null);
    this.selectedTopicId.set(null);
    this.selectedOptionCode.set(null);
    this.chapters.set([]);
    this.topics.set([]);
    this.resources.set([]);
    this.mobileSidebarOpen.set(false);
    this.clearActiveMedia();

    this.loadingContent.set(true);
    this.api.listStudentChapters(subject.mappingSubjectId).subscribe({
      next: res => {
        const list = res.data ?? [];
        this.chapters.set(list);
        this.loadingContent.set(false);
        if (list.length > 0) {
          this.selectChapter(list[0]);
        }
      },
      error: err => {
        this.loadingContent.set(false);
        const parsed = this.api.parseError(err, 'Unable to load chapters.');
        this.errorBanner.set({
          code: parsed.errorCode,
          message: this.formatFriendlyCurriculumError(parsed.status, parsed.errorCode, parsed.message),
        });
      },
    });
  }

  selectChapter(chapter: StudentChapterResponse): void {
    if (this.animationSession.hasToken() && !this.animationSession.isExpired()) {
      void this.animationSession.recordMeaningfulInteraction('CHAPTER_SWITCH');
    }
    this.selectedChapter.set(chapter);
    this.selectedTopicId.set(null);
    this.topics.set(chapter.topics ?? []);
    this.mobileSidebarOpen.set(false);
    this.clearActiveMedia();
    this.loadResources(chapter.id);
  }

  filterByTopic(topicId: number | null): void {
    const chapter = this.selectedChapter();
    if (!chapter) return;
    if (this.animationSession.hasToken() && !this.animationSession.isExpired()) {
      void this.animationSession.recordMeaningfulInteraction('USER_CLICK');
    }
    this.selectedTopicId.set(topicId);
    this.loadResources(chapter.id);
  }

  filterByOption(optionCode: string | null): void {
    const chapter = this.selectedChapter();
    if (!chapter) return;
    if (optionCode && !this.enabledOptionCodes().has(optionCode.toUpperCase())) {
      return;
    }
    if (this.animationSession.hasToken() && !this.animationSession.isExpired()) {
      void this.animationSession.recordMeaningfulInteraction('USER_CLICK');
    }
    this.selectedOptionCode.set(optionCode);
    this.loadResources(chapter.id);
  }

  loadResources(chapterId: number): void {
    this.loadingContent.set(true);
    this.api.listStudentResources(chapterId, {
      topicId: this.selectedTopicId(),
      learningOptionCode: this.selectedOptionCode(),
      page: 0,
      size: 50,
    }).subscribe({
      next: res => {
        this.resources.set(res.data?.items ?? []);
        this.loadingContent.set(false);
      },
      error: err => {
        this.loadingContent.set(false);
        const parsed = this.api.parseError(err, 'Unable to load chapter resources.');
        this.errorBanner.set({
          code: parsed.errorCode,
          message: this.formatFriendlyCurriculumError(parsed.status, parsed.errorCode, parsed.message),
        });
      },
    });
  }

  async openResource(resource: StudentResourceResponse): Promise<void> {
    this.mediaError.set(null);
    this.loadingMedia.set(true);

    if (this.animationSession.hasToken()) {
      await this.animationSession.closeActiveSession();
    }

    this.activeResource.set(resource);
    this.activeMedia.set(null);
    this.safeMediaUrl.set(null);
    this.isVideoPlaying.set(false);
    this.videoCurrentTime.set(0);
    this.videoDuration.set(0);

    try {
      let token: string | null = null;
      if (resource.requiresVideoSession) {
        const session = await this.animationSession.startSession(resource.id);
        token = session.animationSessionToken;
      }
      await this.fetchAndDisplayMediaUrl(resource, token);
    } catch (err) {
      this.loadingMedia.set(false);
      if (!this.animationSession.handlePotentialAnimationExpiryError(err)) {
        this.mediaError.set(this.api.parseError(err, 'Unable to load resource media.').message);
      }
    }
  }

  private async fetchAndDisplayMediaUrl(resource: StudentResourceResponse, animationToken: string | null): Promise<void> {
    const assetType = resource.learningOptionCode === 'PPT' ? 'PREVIEW' : 'AUTO';
    this.api.getStudentMediaUrl(resource.id, assetType, animationToken).subscribe({
      next: res => {
        const media = res.data;
        this.activeMedia.set(media);
        const isInlineEmbed = !media.mimeType.startsWith('video/') && !media.mimeType.startsWith('image/');
        this.safeMediaUrl.set(
          isInlineEmbed ? this.sanitizer.bypassSecurityTrustResourceUrl(media.deliveryUrl) : null
        );
        this.loadingMedia.set(false);
      },
      error: err => {
        this.loadingMedia.set(false);
        if (this.animationSession.handlePotentialAnimationExpiryError(err)) {
          this.activeMedia.set(null);
          return;
        }
        this.mediaError.set(this.api.parseError(err, 'Media playback URL is currently unavailable.').message);
      },
    });
  }

  // Meaningful interaction handlers for animation video (never fired on passive playback)
  togglePlayPause(): void {
    const video = this.animationVideoRef?.nativeElement;
    if (!video || this.animationSession.isExpired()) return;
    if (video.paused) {
      void video.play();
      this.isVideoPlaying.set(true);
    } else {
      video.pause();
      this.isVideoPlaying.set(false);
    }
    void this.animationSession.recordMeaningfulInteraction('PAUSE_RESUME');
  }

  seekBy(deltaSeconds: number): void {
    const video = this.animationVideoRef?.nativeElement;
    if (!video || this.animationSession.isExpired()) return;
    const duration = Number.isFinite(video.duration) ? video.duration : this.videoDuration();
    const target = Math.max(0, Math.min(duration || 0, video.currentTime + deltaSeconds));
    video.currentTime = target;
    this.videoCurrentTime.set(target);
    void this.animationSession.recordMeaningfulInteraction('SEEK_SCRUB');
  }

  onScrubChange(newSeconds: number): void {
    const video = this.animationVideoRef?.nativeElement;
    if (!video || this.animationSession.isExpired()) return;
    video.currentTime = Number(newSeconds);
    this.videoCurrentTime.set(Number(newSeconds));
    void this.animationSession.recordMeaningfulInteraction('SEEK_SCRUB');
  }

  onPassiveTimeUpdate(event: Event): void {
    const video = event.target as HTMLVideoElement;
    this.videoCurrentTime.set(Math.floor(video.currentTime || 0));
    if (Number.isFinite(video.duration)) {
      this.videoDuration.set(Math.floor(video.duration));
    }
    if (this.animationSession.isExpired()) {
      video.pause();
      this.activeMedia.set(null);
    }
  }

  continueAnimationSession(): void {
    void this.animationSession.continueSession();
  }

  async submitAnimationReauth(): Promise<void> {
    const pwd = this.reauthPassword();
    const res = this.activeResource();
    if (!pwd || !res) {
      this.reauthError.set('Enter your TAPAXE password to continue viewing.');
      return;
    }
    this.reauthError.set(null);
    try {
      const updated = await this.animationSession.reauthenticate(pwd);
      this.reauthPassword.set('');
      const token = updated.animationSessionToken ?? this.animationSession.getToken();
      await this.fetchAndDisplayMediaUrl(res, token);
    } catch (err) {
      this.reauthError.set(this.api.parseError(err, 'Invalid password. Try again.').message);
    }
  }

  clearActiveMedia(): void {
    if (this.animationSession.hasToken()) {
      void this.animationSession.closeActiveSession();
    }
    this.activeResource.set(null);
    this.activeMedia.set(null);
    this.safeMediaUrl.set(null);
    this.mediaError.set(null);
  }

  optionIcon(code: string): string {
    return FIVE_LEARNING_OPTIONS.find(o => o.code === code.toUpperCase())?.icon ?? 'description';
  }

  formatBytes(bytes: number | null | undefined): string {
    if (!bytes || bytes <= 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  formatSeconds(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  private formatFriendlyCurriculumError(status: number, errorCode: string | null, fallbackMessage: string): string {
    if (status === 0 || status >= 500) {
      return 'Server temporarily unavailable. Please try again in a moment.';
    }
    switch (errorCode) {
      case 'ELEARNING_ENROLLMENT_NOT_FOUND':
        return 'Student enrollment not found. Please ask your school administrator to verify your student record.';
      case 'ELEARNING_SCHOOL_NOT_ENABLED':
        return 'School E-Learning is not enabled for your school yet.';
      case 'ELEARNING_ACADEMIC_MAPPING_NOT_CONFIGURED':
        return 'Academic mapping not configured for your enrolled class.';
      case 'ELEARNING_NO_PUBLISHED_CURRICULUM':
        return 'No published curriculum available for your enrolled class yet.';
      default:
        return fallbackMessage || 'Unable to load curriculum data.';
    }
  }

  ngOnDestroy(): void {
    this.clearActiveMedia();
  }
}
