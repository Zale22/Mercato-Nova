import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Discount } from './product.service';
import { buildApiUrl } from '../utils/api';

@Injectable({
  providedIn: 'root'
})
export class DiscountService {
  private apiUrl = buildApiUrl('/discounts');

  constructor(private http: HttpClient) {}

  getDiscounts(filters?: { q?: string; targetType?: string; status?: string }): Observable<Discount[]> {
    let params = new HttpParams();

    if (filters?.q?.trim()) {
      params = params.set('q', filters.q.trim());
    }
    if (filters?.targetType?.trim()) {
      params = params.set('targetType', filters.targetType.trim());
    }
    if (filters?.status?.trim()) {
      params = params.set('status', filters.status.trim());
    }

    return this.http.get<Discount[]>(this.apiUrl, { params });
  }

  createDiscount(payload: {
    name?: string;
    targetType: 'product' | 'tag';
    targetIds: number[];
    percentage: number;
    startsAt?: string | null;
    endsAt?: string | null;
  }): Observable<Discount[]> {
    return this.http.post<Discount[]>(this.apiUrl, payload);
  }

  deactivateDiscount(id: number): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>(`${this.apiUrl}/${id}/deactivate`, {});
  }

  deleteDiscount(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${id}`);
  }
}
