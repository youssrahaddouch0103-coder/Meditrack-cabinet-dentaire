import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { EntityId } from '../models/common.model';
import { Patient, PatientPage, PatientUpdate } from '../models/patient.model';

@Injectable({ providedIn: 'root' })
export class PatientService {
  private url = `${environment.apiUrl}/patients`;

  constructor(private http: HttpClient) {}

  /** Liste paginée ; `search` porte sur le nom, le prénom et le n° de dossier. */
  list(search = '', page = 1, limit = 10): Observable<PatientPage> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (search.trim()) params = params.set('search', search.trim());
    return this.http.get<PatientPage>(this.url, { params });
  }

  get(id: EntityId): Observable<Patient> {
    return this.http.get<{ patient: Patient }>(`${this.url}/${id}`).pipe(map((res) => res.patient));
  }

  /** Mise à jour par le dentiste : seules les rubriques envoyées changent. */
  update(id: EntityId, changes: PatientUpdate): Observable<Patient> {
    return this.http.put<{ patient: Patient }>(`${this.url}/${id}`, changes).pipe(map((res) => res.patient));
  }
}
