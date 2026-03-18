import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { buildApiUrl } from '../utils/api';

export interface ProductReview {
  id: number;
  productId: number;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
  user: {
    id: number;
    username: string;
    profileImage: string;
  };
}

export interface ProductReviewsResponse {
  averageRating: number;
  reviewCount: number;
  items: ProductReview[];
}

export interface UserReview {
  id: number;
  productId: number;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  private apiBaseUrl = buildApiUrl();

  constructor(private http: HttpClient) {}

  getProductReviews(productId: number) {
    return this.http.get<ProductReviewsResponse>(`${this.apiBaseUrl}/products/${productId}/reviews`);
  }

  getMyReviews() {
    return this.http.get<UserReview[]>(`${this.apiBaseUrl}/my-reviews`);
  }

  saveProductReview(productId: number, payload: { rating: number; comment: string }) {
    return this.http.post<ProductReviewsResponse>(`${this.apiBaseUrl}/products/${productId}/reviews`, payload);
  }

  deleteReview(reviewId: number) {
    return this.http.delete<{ message: string }>(`${this.apiBaseUrl}/reviews/${reviewId}`);
  }
}
