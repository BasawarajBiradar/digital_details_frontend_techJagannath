import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', 'test-jwt-token');

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('attaches Bearer token to secured /api/tapaxe-admin/add/admin and /api/school-admin/dashboard/students', () => {
    http.post('/api/tapaxe-admin/add/admin', {}).subscribe();
    const adminReq = httpMock.expectOne('/api/tapaxe-admin/add/admin');
    expect(adminReq.request.headers.get('Authorization')).toBe('Bearer test-jwt-token');
    adminReq.flush({});

    http.post('/api/school-admin/dashboard/students', {}).subscribe();
    const listReq = httpMock.expectOne('/api/school-admin/dashboard/students');
    expect(listReq.request.headers.get('Authorization')).toBe('Bearer test-jwt-token');
    listReq.flush({});
  });

  it('does not attach Authorization header to /auth/login or /api/student/uid endpoints', () => {
    http.post('/auth/login', {}).subscribe();
    const loginReq = httpMock.expectOne('/auth/login');
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({});

    http.get('/api/student/uid/school-list').subscribe();
    const uidReq = httpMock.expectOne('/api/student/uid/school-list');
    expect(uidReq.request.headers.has('Authorization')).toBe(false);
    uidReq.flush({});
  });
});
