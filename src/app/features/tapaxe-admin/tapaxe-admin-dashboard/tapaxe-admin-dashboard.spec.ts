import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TapaxeAdminDashboard } from './tapaxe-admin-dashboard';

describe('TapaxeAdminDashboard', () => {
  let component: TapaxeAdminDashboard;
  let fixture: ComponentFixture<TapaxeAdminDashboard>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TapaxeAdminDashboard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TapaxeAdminDashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();

    for (const req of httpTesting.match(() => true)) {
      req.flush({ success: true, data: [] });
    }
    await fixture.whenStable();
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
