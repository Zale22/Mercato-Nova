import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UserProfile, UserRole } from './auth.service';
import { buildApiUrl } from '../utils/api';

export interface UserListResponse {
  items: UserProfile[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private apiUrl = buildApiUrl('/users');

  constructor(private http: HttpClient) {}

  getUsers(page = 1, pageSize = 5): Observable<UserListResponse> {
    const params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);
    return this.http.get<UserListResponse>(this.apiUrl, { params });
  }

  createUser(payload: { username: string; email: string; password: string; role: UserRole }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(this.apiUrl, payload);
  }

  deleteUser(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${id}`);
  }
}
