import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { DashboardFooter } from '../../../shared/components/dashboard-footer/dashboard-footer';
import { SchoolAdminOverviewResponse } from '../models/elearning.models';
import { ElearningApiService } from '../services/elearning-api.service';

@Component({
  selector: 'app-school-admin-elearning',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterLink, DashboardFooter],
  templateUrl: './school-admin-elearning.html',
  styleUrl: './school-admin-elearning.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchoolAdminElearningComponent implements OnInit {
  private readonly api = inject(ElearningApiService);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly overview = signal<SchoolAdminOverviewResponse | null>(null);

  readonly readinessPercent = computed(() => {
    const o = this.overview();
    if (!o || !o.totalStudents) return 0;
    return Math.min(100, Math.round((o.resolvedStudents / o.totalStudents) * 100));
  });

  ngOnInit(): void {
    this.loadOverview();
  }

  loadOverview(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.api.getSchoolAdminOverview().subscribe({
      next: res => {
        this.overview.set(res.data ?? null);
        this.loading.set(false);
      },
      error: err => {
        this.errorMessage.set(this.api.parseError(err, 'Unable to load school E-Learning overview.').message);
        this.loading.set(false);
      },
    });
  }
}
