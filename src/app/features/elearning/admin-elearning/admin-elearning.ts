import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuditLogResponse } from '../models/elearning.models';
import { ElearningApiService } from '../services/elearning-api.service';
import { AdminCurriculumPanelComponent } from './admin-curriculum-panel';
import { AdminSchoolsPanelComponent } from './admin-schools-panel';
import { AdminResourcesPanelComponent, ContentSubMode } from './admin-resources-panel';

export type AdminElearningTab = 'dashboard' | 'curriculum' | 'resources' | 'schools' | 'audit';

@Component({
  selector: 'app-admin-elearning',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    RouterLink,
    AdminCurriculumPanelComponent,
    AdminSchoolsPanelComponent,
    AdminResourcesPanelComponent,
  ],
  templateUrl: './admin-elearning.html',
  styleUrl: './admin-elearning.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminElearningComponent implements OnInit {
  private readonly api = inject(ElearningApiService);

  readonly activeTab = signal<AdminElearningTab>('dashboard');
  readonly resourceMode = signal<ContentSubMode>('upload');

  // Dashboard Metrics loaded strictly from real APIs
  readonly totalMappings = signal(0);
  readonly totalSchools = signal(0);
  readonly readySchools = signal(0);
  readonly totalResources = signal(0);
  readonly publishedResources = signal(0);
  readonly recentLogs = signal<AuditLogResponse[]>([]);

  readonly auditLogs = signal<AuditLogResponse[]>([]);
  readonly auditActionFilter = signal('');
  readonly auditSchoolFilter = signal<number | null>(null);
  readonly auditLoading = signal(false);

  ngOnInit(): void {
    this.loadDashboardSummary();
  }

  loadDashboardSummary(): void {
    this.api.listMappings({ page: 0, size: 1 }).subscribe({
      next: r => this.totalMappings.set(r.data?.totalElements ?? 0),
    });
    this.api.listSchools(undefined, 0, 50).subscribe({
      next: r => {
        const items = r.data?.items ?? [];
        this.totalSchools.set(r.data?.totalElements ?? items.length);
        this.readySchools.set(items.filter(s => s.readinessStatus === 'READY').length);
      },
    });
    this.api.listAdminResources({ page: 0, size: 1 }).subscribe({
      next: r => this.totalResources.set(r.data?.totalElements ?? 0),
    });
    this.api.listAdminResources({ status: 'PUBLISHED', page: 0, size: 1 }).subscribe({
      next: r => this.publishedResources.set(r.data?.totalElements ?? 0),
    });
    this.api.listAuditLogs({ page: 0, size: 8 }).subscribe({
      next: r => this.recentLogs.set(r.data?.items ?? []),
    });
  }

  setTab(tab: AdminElearningTab, contentMode: ContentSubMode = 'upload'): void {
    if (tab === 'resources') {
      this.resourceMode.set(contentMode);
    }
    this.activeTab.set(tab);
    if (tab === 'dashboard') {
      this.loadDashboardSummary();
    } else if (tab === 'audit') {
      this.loadAuditLogs();
    }
  }

  loadAuditLogs(): void {
    this.auditLoading.set(true);
    this.api.listAuditLogs({
      actionType: this.auditActionFilter().trim() || undefined,
      schoolId: this.auditSchoolFilter() ?? undefined,
      page: 0,
      size: 50,
    }).subscribe({
      next: r => {
        this.auditLogs.set(r.data?.items ?? []);
        this.auditLoading.set(false);
      },
      error: () => this.auditLoading.set(false),
    });
  }
}
