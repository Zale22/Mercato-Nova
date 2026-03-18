import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Tag } from './product.service';
import { buildApiUrl } from '../utils/api';

@Injectable({
  providedIn: 'root'
})
export class TagService {
  private apiUrl = buildApiUrl('/tags');

  constructor(private http: HttpClient) {}

  getTags(): Observable<Tag[]> {
    return this.http.get<Tag[]>(this.apiUrl);
  }

  createTag(payload: { name: string; slug?: string }): Observable<Tag> {
    return this.http.post<Tag>(this.apiUrl, payload);
  }
}
