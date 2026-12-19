import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { EntityId } from '../models/common.model';
import { TreatmentItemInput, TreatmentPlan, TreatmentPlanStatus } from '../models/treatment-plan.model';

@Injectable({ providedIn: 'root' })
export class TreatmentPlanService {
  private readonly mine = `${environment.apiUrl}/me/dossier/treatment-plans`;

  constructor(private http: HttpClient) {}

  private url(patient: EntityId): string {
    return `${environment.apiUrl}/patients/${patient}/treatment-plans`;
  }

  list(patient: EntityId): Observable<TreatmentPlan[]> {
    return this.http.get<{ plans: TreatmentPlan[] }>(this.url(patient)).pipe(map(({ plans }) => plans));
  }

  create(patient: EntityId, items: TreatmentItemInput[]): Observable<TreatmentPlan> {
    return this.http.post<{ plan: TreatmentPlan }>(this.url(patient), { items }).pipe(map(({ plan }) => plan));
  }

  update(patient: EntityId, id: EntityId, items: TreatmentItemInput[], status: TreatmentPlanStatus, version: number): Observable<TreatmentPlan> {
    return this.http.put<{ plan: TreatmentPlan }>(`${this.url(patient)}/${id}`, { items, status, version })
      .pipe(map(({ plan }) => plan));
  }

  listMine(): Observable<TreatmentPlan[]> {
    return this.http.get<{ plans: TreatmentPlan[] }>(this.mine).pipe(map(({ plans }) => plans));
  }

  downloadMine(id: EntityId): Observable<Blob> {
    return this.http.get(`${this.mine}/${id}/pdf`, { responseType: 'blob' });
  }
}
