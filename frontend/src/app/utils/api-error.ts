import { HttpErrorResponse } from '@angular/common/http';

export const getApiErrorMessage = (error: HttpErrorResponse, fallback: string): string => {
  if (error.status === 0) {
    return 'Backend non raggiungibile.';
  }

  if (error.status === 401) {
    return error.error?.message || 'Credenziali non valide.';
  }

  if (error.status === 403) {
    return error.error?.message || 'Permessi insufficienti.';
  }

  if (error.status === 429) {
    return error.error?.message || 'Troppe richieste ravvicinate.';
  }

  if (error.status >= 500) {
    return error.error?.message || 'Errore del server.';
  }

  return error.error?.message || fallback;
};
