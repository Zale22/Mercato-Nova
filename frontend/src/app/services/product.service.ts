import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { buildApiUrl } from '../utils/api';

export interface Tag {
  id: number;
  name: string;
  slug: string;
}

export interface CatalogAttribute {
  id: number;
  name: string;
  slug: string;
  hex?: string | null;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  image: string;
  price: number;
  originalPrice: number;
  finalPrice: number;
  hasActiveDiscount: boolean;
  discountPercentage: number;
  discountSource: 'product' | 'tag' | null;
  tags: Tag[];
  stock: number;
  isAvailable: boolean;
  color: CatalogAttribute | null;
  material: CatalogAttribute | null;
  averageRating: number;
  reviewCount: number;
}

export interface Discount {
  id: number;
  name: string;
  targetType: 'product' | 'tag';
  targetId: number;
  percentage: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  status: 'active' | 'inactive';
  createdAt: string;
  createdByUsername: string | null;
  productName: string | null;
  tagName: string | null;
}

export interface CatalogFiltersResponse {
  tags: Tag[];
  colors: CatalogAttribute[];
  materials: CatalogAttribute[];
}

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private apiUrl = buildApiUrl('/products');
  private catalogFiltersUrl = buildApiUrl('/catalog-filters');
  private colorsUrl = buildApiUrl('/colors');
  private materialsUrl = buildApiUrl('/materials');

  constructor(private http: HttpClient) { }

  getProducts(filters?: { q?: string; tagIds?: number[]; colorIds?: number[]; materialIds?: number[]; discounted?: boolean }): Observable<Product[]> {
    let params = new HttpParams();

    if (filters?.q?.trim()) {
      params = params.set('q', filters.q.trim());
    }

    if (filters?.tagIds?.length) {
      params = params.set('tagIds', filters.tagIds.join(','));
    }

    if (filters?.colorIds?.length) {
      params = params.set('colorIds', filters.colorIds.join(','));
    }

    if (filters?.materialIds?.length) {
      params = params.set('materialIds', filters.materialIds.join(','));
    }

    if (filters?.discounted) {
      params = params.set('discounted', 'true');
    }

    return this.http.get<Product[]>(this.apiUrl, { params });
  }

  getCatalogFilters(): Observable<CatalogFiltersResponse> {
    return this.http.get<CatalogFiltersResponse>(this.catalogFiltersUrl);
  }

  createProduct(product: { name: string; description: string; image: string; price: number; stock: number; colorId: number; materialId: number; tagIds: number[] }): Observable<Product> {
    return this.http.post<Product>(this.apiUrl, product);
  }

  generateProductImage(payload: { name: string; description: string }): Observable<{ image: string }> {
    return this.http.post<{ image: string }>(`${this.apiUrl}/generate-image`, payload);
  }

  updateProduct(id: number, product: { name: string; description: string; image: string; price: number; stock: number; colorId: number; materialId: number; tagIds: number[] }): Observable<Product> {
    return this.http.put<Product>(`${this.apiUrl}/${id}`, product);
  }

  deleteProduct(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${id}`);
  }

  createColor(payload: { name: string; slug?: string; hex?: string | null }): Observable<CatalogAttribute> {
    return this.http.post<CatalogAttribute>(this.colorsUrl, payload);
  }

  createMaterial(payload: { name: string; slug?: string }): Observable<CatalogAttribute> {
    return this.http.post<CatalogAttribute>(this.materialsUrl, payload);
  }
}
