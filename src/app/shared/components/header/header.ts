import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { ProfileApiService } from '@core/services/profile-api';

const AUTH_ENTRY_PATHS = ['/login', '/forgot-password', '/reset-password'];

function isPublicPortalPath(rawUrl: string): boolean {
  const path = rawUrl.split('?')[0].split('#')[0] || '/';
  if (path === '/' || AUTH_ENTRY_PATHS.some(prefix => path.startsWith(prefix))) {
    return true;
  }
  if (path.startsWith('/register/') || path.startsWith('/teacher-register/') || path.startsWith('/student/uid/')) {
    return true;
  }
  const studentDynamicMatch = /^\/student\/([^/]+)$/.exec(path);
  if (studentDynamicMatch) {
    const knownStudentSubroutes = new Set([
      'attendance-details',
      'tap-photos',
      'homework',
      'grades',
      'notice',
      'bus-tracking',
      'elearning',
    ]);
    return !knownStudentSubroutes.has(studentDynamicMatch[1]);
  }
  const teacherDynamicMatch = /^\/teacher\/([^/]+)$/.exec(path);
  if (teacherDynamicMatch) {
    const knownTeacherSubroutes = new Set([
      'attendance-details',
      'tap-photos',
      'homework',
      'student-grading',
      'notice',
    ]);
    return !knownTeacherSubroutes.has(teacherDynamicMatch[1]);
  }
  return false;
}

@Component({
  selector: 'app-header',
  imports: [RouterLink, MatIconModule],
  templateUrl: './header.html',
  styleUrl: './header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  private readonly location = inject(Location);
  private readonly router = inject(Router, { optional: true });
  private readonly profileApi = inject(ProfileApiService, { optional: true });

  readonly title = input('');
  readonly showBackButton = input(true);
  readonly signingOut = signal(false);

  private readonly currentUrl = this.router
    ? toSignal(
      this.router.events.pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        map(event => event.urlAfterRedirects),
        startWith(this.router.url || '/')
      ),
      { initialValue: this.router.url || '/' }
    )
    : signal('/');

  readonly shouldShowBackButton = computed(() => {
    if (!this.showBackButton()) {
      return false;
    }
    const url = this.currentUrl().split('?')[0];
    return url !== '/' && !url.startsWith('/login');
  });

  readonly showSignOut = computed(() => {
    if (!this.profileApi) {
      return false;
    }
    // Re-evaluate whenever authVersion changes or route updates.
    this.profileApi.authVersion();
    const url = this.currentUrl();
    return this.profileApi.isAuthenticated() && !isPublicPortalPath(url);
  });

  readonly homeRoute = computed(() => {
    if (!this.profileApi) {
      return '/';
    }
    this.profileApi.authVersion();
    return this.profileApi.isAuthenticated()
      ? this.profileApi.getDashboardRouteForRole(this.profileApi.getRole())
      : '/login';
  });

  goBack(): void {
    this.location.back();
  }

  async signOut(): Promise<void> {
    if (!this.profileApi || this.signingOut()) {
      return;
    }
    this.signingOut.set(true);
    try {
      await this.profileApi.logout();
    } finally {
      this.signingOut.set(false);
    }
  }
}
