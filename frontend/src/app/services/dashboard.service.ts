import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { buildApiUrl } from '../utils/api';

export interface DashboardMetric {
  label: string;
  value: number;
}

export interface DashboardRatedProduct {
  id: number;
  name: string;
  averageRating: number;
  reviewCount: number;
}

export interface DashboardProductCount {
  id: number;
  name: string;
  value: number;
}

export interface DashboardStats {
  summary: {
    totalUsers: number;
    standardUsers: number;
    adminUsers: number;
    superadminUsers: number;
    totalProducts: number;
    outOfStockProducts: number;
    lowStockProducts: number;
    totalDiscounts: number;
    activeDiscounts: number;
    wishlistEntries: number;
    totalReviews: number;
    averageReviewRating: number;
    totalOrders: number;
    totalRevenue: number;
  };
  usersByRole: DashboardMetric[];
  stockDistribution: DashboardMetric[];
  topWishlistedProducts: DashboardProductCount[];
  topRatedProducts: DashboardRatedProduct[];
  ordersByDay: Array<{ day: string; totalOrders: number; revenue: number }>;
  reviewsByRating: Array<{ rating: number; total: number }>;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private apiUrl = buildApiUrl('/admin/dashboard');

  constructor(private http: HttpClient) {}

  getStats() {
    return this.http.get<DashboardStats>(this.apiUrl);
  }
}
