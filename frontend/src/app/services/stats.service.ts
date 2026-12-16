import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ActivityPeriod, ActivityStats } from '../models/activity.model';

@Injectable({ providedIn: 'root' })
export class StatsService {
  private url = `${environment.apiUrl}/stats`;

  constructor(private http: HttpClient) {}

  /** Activité du dentiste connecté, par semaine (8 dernières) ou par mois (6 derniers). */
  activity(period: ActivityPeriod): Observable<ActivityStats> {
    return this.http.get<ActivityStats>(`${this.url}/activity`, { params: new HttpParams().set('period', period) });
  }
}
