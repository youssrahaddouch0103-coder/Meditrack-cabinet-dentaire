import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface SpecialtyReportRow {
  slug: string | null;
  name: string;
  dentists: number;
  total: number;
  consultations: number;
  upcoming: number;
  cancelled: number;
  cancellationRate: number;
}

export interface SpecialtyReport {
  from: string | null;
  to: string | null;
  rows: SpecialtyReportRow[];
  totals: Omit<SpecialtyReportRow, 'slug' | 'name'>;
}

/** Rapports d'activité par spécialité (administrateur, MTD-30). */
@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly url = `${environment.apiUrl}/reports/specialties`;

  constructor(private readonly http: HttpClient) {}

  private params(from: string, to: string): HttpParams {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return params;
  }

  specialties(from: string, to: string): Observable<SpecialtyReport> {
    return this.http.get<SpecialtyReport>(this.url, { params: this.params(from, to) });
  }

  specialtiesCsv(from: string, to: string): Observable<Blob> {
    return this.http.get(`${this.url}/csv`, { params: this.params(from, to), responseType: 'blob' });
  }
}
