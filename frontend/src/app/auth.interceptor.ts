import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './services/auth.service';
import { catchError, throwError } from 'rxjs';
import { apiBaseUrl } from './utils/api';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.token();
  const isApiRequest = req.url.startsWith(apiBaseUrl);

  const finalRequest = token && isApiRequest
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      })
    : req;

  return next(finalRequest).pipe(
    catchError((error: HttpErrorResponse) => throwError(() => error))
  );
};
