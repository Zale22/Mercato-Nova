import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { AuthService, UserRole } from './services/auth.service';

export const authGuard: CanActivateFn = (route: ActivatedRouteSnapshot, state: RouterStateSnapshot) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isLoggedIn()) {
    return router.createUrlTree(['/login'], { queryParams: { redirectTo: state.url } });
  }

  const allowedRoles = route.data['roles'] as UserRole[] | undefined;
  if (allowedRoles?.length && !authService.hasRole(...allowedRoles)) {
    return router.createUrlTree(['/products']);
  }

  return true;
};
