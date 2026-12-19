import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { EntityId } from '../models/common.model';
import { Prescription, PrescriptionInput, PrescriptionVerification } from '../models/prescription.model';

@Injectable({ providedIn: 'root' })
export class PrescriptionService {
  private readonly mine = `${environment.apiUrl}/me/dossier/prescriptions`;
  private readonly verifyUrl = `${environment.apiUrl}/prescriptions/verify`;

  constructor(private http: HttpClient) {}

  private url(patient: EntityId): string {
    return `${environment.apiUrl}/patients/${patient}/prescriptions`;
  }

  list(patient: EntityId): Observable<Prescription[]> {
    return this.http.get<{ prescriptions: Prescription[] }>(this.url(patient))
      .pipe(map(({ prescriptions }) => prescriptions));
  }

  create(patient: EntityId, payload: PrescriptionInput): Observable<Prescription> {
    return this.http.post<{ prescription: Prescription }>(this.url(patient), payload)
      .pipe(map(({ prescription }) => prescription));
  }

  downloadPdf(patient: EntityId, id: EntityId): Observable<Blob> {
    return this.http.get(`${this.url(patient)}/${id}/pdf`, { responseType: 'blob' });
  }

  listMine(): Observable<Prescription[]> {
    return this.http.get<{ prescriptions: Prescription[] }>(this.mine)
      .pipe(map(({ prescriptions }) => prescriptions));
  }

  downloadMine(id: EntityId): Observable<Blob> {
    return this.http.get(`${this.mine}/${id}/pdf`, { responseType: 'blob' });
  }

  verify(code: string): Observable<PrescriptionVerification> {
    return this.http.get<PrescriptionVerification>(`${this.verifyUrl}/${encodeURIComponent(code)}`);
  }
}
