import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { StudentNfcLandingpage } from '@features/student/student-nfc-landingpage/student-nfc-landingpage';
import { ParentBusTracking } from '@features/bus-tracking/parent-bus-tracking/parent-bus-tracking';
import { roleGuard } from './role.guard';

function makeJwtWithExp(expSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'user', exp: expSeconds }));
  return `${header}.${payload}.sig`;
}

describe('roleGuard', () => {
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    localStorage.clear();
  });

  function runGuard(roles: string[]) {
    const route = { data: { roles } } as unknown as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;
    return TestBed.runInInjectionContext(() => roleGuard(route, state));
  }

  it('redirects unauthenticated users to /login', () => {
    const result = runGuard(['driver']);
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('clears expired token and redirects to /login', () => {
    localStorage.setItem('token', makeJwtWithExp(Math.floor(Date.now() / 1000) - 60));
    localStorage.setItem('role', 'driver');

    const result = runGuard(['driver']);
    expect(localStorage.getItem('token')).toBeNull();
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('allows user with matching valid role', () => {
    localStorage.setItem('token', makeJwtWithExp(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('role', 'driver');

    expect(runGuard(['driver'])).toBe(true);
  });

  it('redirects user with wrong role to their own dashboard', () => {
    localStorage.setItem('token', makeJwtWithExp(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('role', 'student');

    const result = runGuard(['school admin']);
    expect(router.serializeUrl(result as UrlTree)).toBe('/student-dashboard');
  });

  it('matches /student/bus-tracking to ParentBusTracking before student/:uid wildcard', async () => {
    localStorage.setItem('token', makeJwtWithExp(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('role', 'student');

    const busTrackingRoute = routes.find(r => r.path === 'student/bus-tracking');
    const uidRoute = routes.find(r => r.path === 'student/:uid');
    expect(busTrackingRoute).toBeDefined();
    expect(uidRoute).toBeDefined();
    expect(routes.indexOf(busTrackingRoute!)).toBeLessThan(routes.indexOf(uidRoute!));

    const navigated = await router.navigateByUrl('/student/bus-tracking');
    expect(navigated).toBe(true);
    expect(router.url).toBe('/student/bus-tracking');
    const leaf = router.routerState.snapshot.root.firstChild;
    expect(leaf?.routeConfig?.path).toBe('student/bus-tracking');
    expect(await busTrackingRoute!.loadComponent!()).toBe(ParentBusTracking);
    expect(uidRoute!.component).toBe(StudentNfcLandingpage);
  });
});
