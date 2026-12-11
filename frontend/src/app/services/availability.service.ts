import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { EntityId } from '../models/common.model';
import { Availability, AvailabilityUpdate, SlotsResponse } from '../models/availability.model';

@Injectable({ providedIn: 'root' })
export class AvailabilityService {
  private url = `${environment.apiUrl}/availability`;

  constructor(private http: HttpClient) {}

  /** Disponibilités du dentiste connecté. */
  getMine(): Observable<Availability> {
    return this.http.get<{ availability: Availability }>(`${this.url}/me`).pipe(map((res) => res.availability));
  }

  saveMine(changes: AvailabilityUpdate): Observable<Availability> {
    return this.http.put<{ availability: Availability }>(`${this.url}/me`, changes).pipe(map((res) => res.availability));
  }

  /** Créneaux libres d'un dentiste (7 jours à partir d'aujourd'hui par défaut). */
  slots(dentistId: EntityId, from?: string, to?: string): Observable<SlotsResponse> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<SlotsResponse>(`${this.url}/${dentistId}/slots`, { params });
  }
}
