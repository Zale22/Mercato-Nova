import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { buildApiUrl } from '../utils/api';

export type UserRole = 'user' | 'admin' | 'superadmin';

export interface AuthResponse {
  token: string;
  username: string;
  email: string;
  role: UserRole;
  profileImage: string;
}

export interface RegisterResponse {
  message: string;
  verificationRequired: boolean;
  email: string;
  devCode?: string;
}

export interface VerifyEmailResponse {
  success: boolean;
  message: string;
}

export interface ResendVerificationResponse {
  resent: boolean;
  message: string;
  email: string;
  devCode?: string;
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  profileImage: string;
  emailVerified?: boolean;
  createdAt?: string;
  averageRating?: number;
  reviewCount?: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = buildApiUrl();
  private storage = typeof localStorage !== 'undefined' ? localStorage : null;

  currentUser = signal<string | null>(this.storage?.getItem('username') ?? null);
  currentEmail = signal<string | null>(this.storage?.getItem('email') ?? null);
  currentRole = signal<UserRole | null>((this.storage?.getItem('role') as UserRole | null) ?? null);
  currentProfileImage = signal<string | null>(this.storage?.getItem('profileImage') ?? null);
  token = signal<string | null>(this.storage?.getItem('token') ?? null);

  constructor(private http: HttpClient) { }

  register(username: string, email: string, password: string): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>(`${this.apiUrl}/register`, { username, email, password });
  }

  login(identifier: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, { identifier, password }).pipe(
      tap((res) => this.setSession(res))
    );
  }

  verifyEmail(email: string, code: string): Observable<VerifyEmailResponse> {
    return this.http.post<VerifyEmailResponse>(`${this.apiUrl}/verify-email`, { email, code });
  }

  resendVerificationCode(email: string): Observable<ResendVerificationResponse> {
    return this.http.post<ResendVerificationResponse>(`${this.apiUrl}/resend-verification-code`, { email });
  }

  getMe(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.apiUrl}/me`).pipe(
      tap((profile) => this.updateLocalProfile(profile))
    );
  }

  updateProfile(payload: { username: string; email: string; profileImage: string }): Observable<UserProfile> {
    return this.http.put<UserProfile>(`${this.apiUrl}/me`, payload).pipe(
      tap((profile) => this.updateLocalProfile(profile))
    );
  }

  logout(): void {
    this.storage?.removeItem('token');
    this.storage?.removeItem('username');
    this.storage?.removeItem('email');
    this.storage?.removeItem('role');
    this.storage?.removeItem('profileImage');
    this.token.set(null);
    this.currentUser.set(null);
    this.currentEmail.set(null);
    this.currentRole.set(null);
    this.currentProfileImage.set(null);
  }

  isLoggedIn(): boolean {
    return !!this.token();
  }

  hasRole(...roles: UserRole[]): boolean {
    const role = this.currentRole();
    return !!role && roles.includes(role);
  }

  canManageProducts(): boolean {
    return this.hasRole('admin', 'superadmin');
  }

  private setSession(res: AuthResponse): void {
    this.storage?.setItem('token', res.token);
    this.storage?.setItem('username', res.username);
    this.storage?.setItem('email', res.email);
    this.storage?.setItem('role', res.role);
    this.storage?.setItem('profileImage', res.profileImage);
    this.token.set(res.token);
    this.currentUser.set(res.username);
    this.currentEmail.set(res.email);
    this.currentRole.set(res.role);
    this.currentProfileImage.set(res.profileImage);
  }

  private updateLocalProfile(profile: UserProfile): void {
    this.storage?.setItem('username', profile.username);
    this.storage?.setItem('email', profile.email);
    this.storage?.setItem('role', profile.role);
    this.storage?.setItem('profileImage', profile.profileImage);
    this.currentUser.set(profile.username);
    this.currentEmail.set(profile.email);
    this.currentRole.set(profile.role);
    this.currentProfileImage.set(profile.profileImage);
  }
}
