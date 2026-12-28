import { Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig, MatSnackBarRef, TextOnlySnackBar } from '@angular/material/snack-bar';

@Injectable({ providedIn: 'root' })
export class ToastService {
  private base: MatSnackBarConfig = {
    duration: 4000,
    horizontalPosition: 'center',
    verticalPosition: 'top',
  };
  private activeErrorRef: MatSnackBarRef<TextOnlySnackBar> | null = null;
  private lastErrorMessage = '';

  constructor(private snackBar: MatSnackBar) {}

  success(message: string) {
    this.clearActiveErrorState();
    this.snackBar.open(message, '✕', {
      ...this.base,
      panelClass: ['toast', 'toast--success'],
    });
  }

  error(message: string) {
    const normalized = message.trim();
    if (this.activeErrorRef && this.lastErrorMessage === normalized) {
      return;
    }

    this.lastErrorMessage = normalized;
    const ref = this.snackBar.open(normalized, '✕', {
      ...this.base,
      duration: 5000,
      panelClass: ['toast', 'toast--error'],
    });
    this.activeErrorRef = ref;
    ref.afterDismissed().subscribe(() => {
      if (this.activeErrorRef === ref) {
        this.clearActiveErrorState();
      }
    });
  }

  info(message: string) {
    this.clearActiveErrorState();
    this.snackBar.open(message, '✕', {
      ...this.base,
      panelClass: ['toast', 'toast--info'],
    });
  }

  private clearActiveErrorState() {
    this.activeErrorRef = null;
    this.lastErrorMessage = '';
  }
}