import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { Role } from '../models/auth.model';

export interface ManagedUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  title?: string;
  active?: boolean;
  lastLoginAt?: string;
  specialty?: { name: string; slug: string } | null;
}

/** Gestion des comptes par l'administrateur (GET /api/users, rôle, activation). */
@Injectable({ providedIn: 'root' })
export class UserAdminService {
  private readonly url = `${environment.apiUrl}/users`;

  constructor(private readonly http: HttpClient) {}

  list(role: Role | ''): Observable<ManagedUser[]> {
    const params = role ? new HttpParams().set('role', role) : undefined;
    return this.http.get<{ users: ManagedUser[] }>(this.url, { params }).pipe(map((res) => res.users));
  }

  setRole(id: string, role: Role): Observable<ManagedUser> {
    return this.http.patch<{ user: ManagedUser }>(`${this.url}/${id}/role`, { role }).pipe(map((res) => res.user));
  }

  setActive(id: string, active: boolean): Observable<ManagedUser> {
    return this.http.patch<{ user: ManagedUser }>(`${this.url}/${id}/active`, { active }).pipe(map((res) => res.user));
  }
}
