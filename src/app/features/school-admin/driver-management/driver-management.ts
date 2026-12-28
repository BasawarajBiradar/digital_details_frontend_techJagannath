import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { ToastService } from '@core/services/toast-service';
import { DashboardFooter } from '@shared/components/dashboard-footer/dashboard-footer';
import { BusTrackingApiService } from '../../bus-tracking/services/bus-tracking-api.service';
import { BusSummary, DriverSummary } from '../../bus-tracking/models/bus-tracking.models';

type ManagementTab = 'drivers' | 'buses';

@Component({
  selector: 'app-driver-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, DatePipe, DashboardFooter],
  templateUrl: './driver-management.html',
  styleUrl: './driver-management.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriverManagement implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly busApi = inject(BusTrackingApiService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<ManagementTab>('drivers');
  readonly drivers = signal<DriverSummary[]>([]);
  readonly buses = signal<BusSummary[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);

  readonly editingDriverId = signal<number | null>(null);
  readonly submittingDriver = signal(false);
  readonly submittingBus = signal(false);
  readonly busyDriverId = signal<number | null>(null);
  readonly busyBusId = signal<number | null>(null);
  readonly selectedDriverByBus = signal<Record<number, number | null>>({});

  readonly activeDriversCount = computed(() => this.drivers().filter(d => d.isActive).length);
  readonly activeBusesCount = computed(() => this.buses().filter(b => b.isActive).length);
  readonly sharingBusesCount = computed(() => this.buses().filter(b => b.isSharing).length);

  readonly availableDrivers = computed(() =>
    this.drivers().filter(d => d.isActive && d.assignedBusId === null)
  );

  readonly driverForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    mobileNumber: ['', [Validators.required, Validators.pattern(/^[0-9+\-\s()]{10,16}$/)]],
    emailId: ['', [Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
  });

  readonly busForm = this.fb.group({
    busNumber: ['', [Validators.required, Validators.maxLength(50)]],
  });

  ngOnInit(): void {
    this.loadAll();
  }

  setTab(tab: ManagementTab): void {
    this.activeTab.set(tab);
  }

  loadAll(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.busApi.listDrivers().subscribe({
      next: (driverList) => {
        this.drivers.set(driverList);
        this.busApi.listSchoolBuses().subscribe({
          next: (busList) => {
            this.buses.set(busList);
            this.loading.set(false);
          },
          error: (err) => {
            this.loading.set(false);
            this.loadError.set(this.extractError(err, 'Failed to load buses.'));
          },
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(this.extractError(err, 'Failed to load drivers.'));
      },
    });
  }

  startEditDriver(driver: DriverSummary): void {
    this.editingDriverId.set(driver.id);
    this.driverForm.reset({
      fullName: driver.fullName,
      mobileNumber: driver.mobileNumber,
      emailId: driver.emailId ?? '',
      password: '',
    });
    const pwdControl = this.driverForm.controls.password;
    pwdControl.setValidators([Validators.minLength(8), Validators.maxLength(100)]);
    pwdControl.updateValueAndValidity();
  }

  cancelEditDriver(): void {
    this.editingDriverId.set(null);
    this.driverForm.reset({ fullName: '', mobileNumber: '', emailId: '', password: '' });
    const pwdControl = this.driverForm.controls.password;
    pwdControl.setValidators([Validators.required, Validators.minLength(8), Validators.maxLength(100)]);
    pwdControl.updateValueAndValidity();
  }

  submitDriver(): void {
    if (this.submittingDriver()) {
      return;
    }
    this.driverForm.markAllAsTouched();
    if (this.driverForm.invalid) {
      return;
    }

    const raw = this.driverForm.getRawValue();
    const fullName = (raw.fullName ?? '').trim();
    const mobileNumber = (raw.mobileNumber ?? '').trim();
    const emailId = (raw.emailId ?? '').trim() || null;
    const password = (raw.password ?? '').trim();
    const editId = this.editingDriverId();

    this.submittingDriver.set(true);

    const request$ = editId !== null
      ? this.busApi.updateDriver(editId, {
          fullName,
          mobileNumber,
          emailId,
          newPassword: password || null,
        })
      : this.busApi.createDriver({
          fullName,
          mobileNumber,
          emailId,
          password,
        });

    request$.pipe(finalize(() => this.submittingDriver.set(false))).subscribe({
      next: () => {
        this.toast.success(editId !== null ? 'Driver updated successfully.' : 'Driver account created.');
        this.cancelEditDriver();
        this.loadAll();
      },
      error: (err) => {
        this.toast.error(this.extractError(err, 'Unable to save driver account.'));
      },
    });
  }

  toggleDriverStatus(driver: DriverSummary): void {
    if (this.busyDriverId() === driver.id) {
      return;
    }
    const nextStatus = !driver.isActive;
    this.busyDriverId.set(driver.id);

    this.busApi
      .updateDriverStatus(driver.id, { isActive: nextStatus })
      .pipe(finalize(() => this.busyDriverId.set(null)))
      .subscribe({
        next: () => {
          this.toast.success(nextStatus ? 'Driver reactivated.' : 'Driver deactivated and sharing stopped.');
          this.loadAll();
        },
        error: (err) => {
          this.toast.error(this.extractError(err, 'Unable to update driver status.'));
        },
      });
  }

  submitBus(): void {
    if (this.submittingBus()) {
      return;
    }
    this.busForm.markAllAsTouched();
    if (this.busForm.invalid) {
      return;
    }

    const busNumber = (this.busForm.controls.busNumber.value ?? '').trim();
    this.submittingBus.set(true);

    this.busApi
      .createBus({ busNumber })
      .pipe(finalize(() => this.submittingBus.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Bus registered successfully.');
          this.busForm.reset({ busNumber: '' });
          this.loadAll();
        },
        error: (err) => {
          this.toast.error(this.extractError(err, 'Unable to register bus.'));
        },
      });
  }

  toggleBusStatus(bus: BusSummary): void {
    if (this.busyBusId() === bus.busId) {
      return;
    }
    const nextStatus = !bus.isActive;
    this.busyBusId.set(bus.busId);

    this.busApi
      .updateBusStatus(bus.busId, { isActive: nextStatus })
      .pipe(finalize(() => this.busyBusId.set(null)))
      .subscribe({
        next: () => {
          this.toast.success(nextStatus ? 'Bus activated.' : 'Bus deactivated.');
          this.loadAll();
        },
        error: (err) => {
          this.toast.error(this.extractError(err, 'Unable to update bus status.'));
        },
      });
  }

  onSelectDriverForBus(busId: number, rawValue: string): void {
    const parsed = rawValue ? Number(rawValue) : null;
    this.selectedDriverByBus.update(map => ({ ...map, [busId]: parsed }));
  }

  assignDriver(bus: BusSummary): void {
    if (this.busyBusId() === bus.busId) {
      return;
    }
    const driverUserId = this.selectedDriverByBus()[bus.busId];
    if (!driverUserId) {
      this.toast.info('Select an available driver first.');
      return;
    }

    this.busyBusId.set(bus.busId);
    this.busApi
      .assignDriverToBus(bus.busId, { driverUserId })
      .pipe(finalize(() => this.busyBusId.set(null)))
      .subscribe({
        next: () => {
          this.toast.success(`Driver assigned to ${bus.busNumber}.`);
          this.selectedDriverByBus.update(map => ({ ...map, [bus.busId]: null }));
          this.loadAll();
        },
        error: (err) => {
          this.toast.error(this.extractError(err, 'Unable to assign driver to bus.'));
        },
      });
  }

  unassignDriver(bus: BusSummary): void {
    if (this.busyBusId() === bus.busId) {
      return;
    }
    this.busyBusId.set(bus.busId);
    this.busApi
      .unassignDriverFromBus(bus.busId)
      .pipe(finalize(() => this.busyBusId.set(null)))
      .subscribe({
        next: () => {
          this.toast.success(`Driver unassigned from ${bus.busNumber}.`);
          this.loadAll();
        },
        error: (err) => {
          this.toast.error(this.extractError(err, 'Unable to unassign driver.'));
        },
      });
  }

  private extractError(err: any, fallback: string): string {
    if (err?.status === 0) {
      return 'Unable to reach server. Please check your connection.';
    }
    const validationMsg = err?.error?.errors?.[0]?.message;
    if (typeof validationMsg === 'string' && validationMsg.trim()) {
      return validationMsg.trim();
    }
    const msg = err?.error?.message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
    return fallback;
  }
}
