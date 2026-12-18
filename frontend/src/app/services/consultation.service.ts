import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { EntityId } from '../models/common.model';
import { Consultation, ConsultationAppointment, ConsultationFields } from '../models/consultation.model';

@Injectable({ providedIn: 'root' })
export class ConsultationService {
  private url = `${environment.apiUrl}/consultations`;

  constructor(private http: HttpClient) {}

  /** Rendez-vous du dentiste connecté et son compte-rendu (null s'il n'est pas encore saisi). */
  forAppointment(appointmentId: EntityId): Observable<{ appointment: ConsultationAppointment; consultation: Consultation | null }> {
    return this.http.get<{ appointment: ConsultationAppointment; consultation: Consultation | null }>(
      `${this.url}/appointment/${appointmentId}`
    );
  }

  create(appointmentId: EntityId, fields: ConsultationFields): Observable<Consultation> {
    return this.http.post<{ consultation: Consultation }>(this.url, { appointmentId, ...fields })
      .pipe(map((res) => res.consultation));
  }

  update(id: EntityId, fields: Partial<ConsultationFields>): Observable<Consultation> {
    return this.http.put<{ consultation: Consultation }>(`${this.url}/${id}`, fields)
      .pipe(map((res) => res.consultation));
  }

  /** Comptes-rendus d'un dossier patient, du plus récent au plus ancien. */
  listForPatient(patientId: EntityId): Observable<Consultation[]> {
    return this.http.get<{ consultations: Consultation[] }>(`${environment.apiUrl}/patients/${patientId}/consultations`)
      .pipe(map((res) => res.consultations));
  }
}
