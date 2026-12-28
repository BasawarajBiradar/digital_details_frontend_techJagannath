import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { ProfileApiService } from '@core/services/profile-api';
import { routes } from '../../../app.routes';
import { HeaderComponent } from './header';

function makeJwtWithExp(expSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'user@tapaxe.local', exp: expSeconds }));
  return `${header}.${payload}.sig`;
}

describe('HeaderComponent (Global Sign Out)', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let component: HeaderComponent;
  let profileApi: ProfileApiService;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    router = TestBed.inject(Router);
    profileApi = TestBed.inject(ProfileApiService);
    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('hides Sign Out on /login even when unauthenticated', async () => {
    await router.navigateByUrl('/login');
    fixture.detectChanges();
    expect(component.showSignOut()).toBe(false);
    expect(fixture.nativeElement.querySelector('.header__signout-btn')).toBeNull();
  });

  it('shows Sign Out for all 5 authenticated roles and clears session + cleanups on click', async () => {
    const cleanupSpy = vi.fn();
    profileApi.registerLogoutCleanup(cleanupSpy);
    const futureExp = Math.floor(Date.now() / 1000) + 3600;

    const roleRoutes: Array<[string, string]> = [
      ['tapex admin', '/tapaxe-admin-dashboard'],
      ['school admin', '/school-admin-dashboard'],
      ['teacher', '/teacher-dashboard'],
      ['student', '/student-dashboard'],
      ['driver', '/driver/bus-tracking'],
    ];

    for (const [role, path] of roleRoutes) {
      localStorage.setItem('token', makeJwtWithExp(futureExp));
      localStorage.setItem('role', role);
      profileApi.notifySessionUpdated();
      await router.navigateByUrl(path);
      fixture.detectChanges();

      expect(component.showSignOut()).toBe(true);
      expect(fixture.nativeElement.querySelector('.header__signout-btn')).not.toBeNull();
    }

    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await component.signOut();

    expect(cleanupSpy).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('role')).toBeNull();
    expect(navSpy).toHaveBeenCalledWith(['/login'], { replaceUrl: true });
    navSpy.mockRestore();

    // Protected routes for all 5 portals must redirect to /login after sign-out
    for (const [, protectedPath] of roleRoutes) {
      await router.navigateByUrl(protectedPath);
      expect(router.url).toBe('/login');
    }
  });
});
