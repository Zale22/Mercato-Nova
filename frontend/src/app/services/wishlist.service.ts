import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';
import { Product } from './product.service';
import { buildApiUrl } from '../utils/api';

export interface WishlistResponse {
  ids: number[];
  items: Product[];
}

@Injectable({
  providedIn: 'root'
})
export class WishlistService {
  private apiUrl = buildApiUrl('/wishlist');
  ids = signal<number[]>([]);
  items = signal<Product[]>([]);

  constructor(private http: HttpClient) {}

  load() {
    return this.http.get<WishlistResponse>(this.apiUrl).pipe(
      tap((response) => {
        this.ids.set(response.ids);
        this.items.set(response.items);
      })
    );
  }

  isWishlisted(productId: number): boolean {
    return this.ids().includes(productId);
  }

  add(productId: number) {
    return this.http.post<{ message: string }>(`${this.apiUrl}/${productId}`, {}).pipe(
      tap(() => this.ids.set([...new Set([...this.ids(), productId])]))
    );
  }

  remove(productId: number) {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${productId}`).pipe(
      tap(() => {
        this.ids.set(this.ids().filter((id) => id !== productId));
        this.items.set(this.items().filter((item) => item.id !== productId));
      })
    );
  }
}
