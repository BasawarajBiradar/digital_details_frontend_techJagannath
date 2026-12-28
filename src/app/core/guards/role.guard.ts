import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ProfileApiService } from '@core/services/profile-api';

export const roleGuard: CanActivateFn = (route) => {
  const profileApi = inject(ProfileApiService);
  const router = inject(Router);

  if (!profileApi.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  const allowedRoles = (route.data?.['roles'] as readonly string[] | undefined) ?? [];
  if (allowedRoles.length === 0 || profileApi.hasAnyRole(allowedRoles)) {
    return true;
  }

  return router.createUrlTree([profileApi.getDashboardRouteForRole(profileApi.getRole())]);
};
