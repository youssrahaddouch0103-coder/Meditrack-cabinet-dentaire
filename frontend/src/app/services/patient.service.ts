import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { EntityId } from '../models/common.model';
import { LinkedAccount, NewPatient, Patient, PatientPage, PatientUpdate } from '../models/patient.model';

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

  /** Création d'un dossier par le dentiste ; le n° de dossier est attribué par l'API. */
  create(patient: NewPatient): Observable<Patient> {
    return this.http.post<{ patient: Patient }>(this.url, patient).pipe(map((res) => res.patient));
  }

  get(id: EntityId): Observable<Patient> {
    return this.http.get<{ patient: Patient }>(`${this.url}/${id}`).pipe(map((res) => res.patient));
  }

  /** Mise à jour par le dentiste : seules les rubriques envoyées changent. */
  update(id: EntityId, changes: PatientUpdate): Observable<Patient> {
    return this.http.put<{ patient: Patient }>(`${this.url}/${id}`, changes).pipe(map((res) => res.patient));
  }

  /** Compte en ligne du patient rattaché au dossier (null s'il n'y en a pas). */
  getAccount(id: EntityId): Observable<LinkedAccount | null> {
    return this.http.get<{ account: LinkedAccount | null }>(`${this.url}/${id}/account`).pipe(map((res) => res.account));
  }

  linkAccount(id: EntityId, email: string): Observable<LinkedAccount> {
    return this.http.put<{ account: LinkedAccount }>(`${this.url}/${id}/account`, { email }).pipe(map((res) => res.account));
  }

  unlinkAccount(id: EntityId): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}/account`);
  }

  /** Espace patient : son propre dossier. */
  getMine(): Observable<Patient> {
    return this.http.get<{ patient: Patient }>(`${environment.apiUrl}/me/dossier`).pipe(map((res) => res.patient));
  }

  /** Espace patient : la fiche au format PDF. */
  downloadMinePdf(): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/me/dossier/pdf`, { responseType: 'blob' });
  }
}
