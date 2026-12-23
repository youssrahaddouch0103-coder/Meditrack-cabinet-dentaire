import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { EntityId } from '../models/common.model';
import { BookableDentist, PatientAppointment } from '../models/appointment.model';

/** Prise de rendez-vous en ligne par le patient connecté. */
@Injectable({ providedIn: 'root' })
export class AppointmentService {
  private url = `${environment.apiUrl}/appointments`;

  constructor(private http: HttpClient) {}

  /** Dentistes qui ont publié leurs horaires. */
  dentists(): Observable<BookableDentist[]> {
    return this.http.get<{ dentists: BookableDentist[] }>(`${environment.apiUrl}/availability/dentists`)
      .pipe(map((res) => res.dentists));
  }

  /** Rendez-vous du patient connecté, du plus ancien au plus récent. */
  mine(): Observable<PatientAppointment[]> {
    return this.http.get<{ appointments: PatientAppointment[] }>(`${this.url}/mine`).pipe(map((res) => res.appointments));
  }

  book(dentist: EntityId, date: string, start: string, reason: string): Observable<PatientAppointment> {
    const body = reason.trim() ? { dentist, date, start, reason: reason.trim() } : { dentist, date, start };
    return this.http.post<{ appointment: PatientAppointment }>(this.url, body).pipe(map((res) => res.appointment));
  }
}
