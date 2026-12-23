import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ReportService } from './report.service';
import { UserAdminService } from './user-admin.service';

describe('ReportService et UserAdminService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('demande le rapport par spécialité sur la période, et son export CSV', () => {
    const reports = TestBed.inject(ReportService);
    reports.specialties('2026-12-01', '2026-12-31').subscribe();
    http.expectOne((r) => r.url === '/api/reports/specialties' && r.params.get('from') === '2026-12-01' && r.params.get('to') === '2026-12-31').flush({ rows: [], totals: {} });
    reports.specialtiesCsv('', '').subscribe();
    const csv = http.expectOne((r) => r.url === '/api/reports/specialties/csv' && !r.params.has('from'));
    expect(csv.request.responseType).toBe('blob');
    csv.flush(new Blob(['a;b']));
  });

  it('liste les comptes par rôle et modifie rôle et activation', () => {
    const users = TestBed.inject(UserAdminService);
    users.list('dentiste').subscribe((list) => expect(list.length).toBe(1));
    http.expectOne((r) => r.url === '/api/users' && r.params.get('role') === 'dentiste').flush({ users: [{ id: 'u1' }] });
    users.setRole('u1', 'assistant').subscribe();
    const role = http.expectOne('/api/users/u1/role');
    expect(role.request.method).toBe('PATCH');
    expect(role.request.body).toEqual({ role: 'assistant' });
    role.flush({ user: { id: 'u1', role: 'assistant' } });
    users.setActive('u1', false).subscribe();
    expect(http.expectOne('/api/users/u1/active').request.body).toEqual({ active: false });
  });
});
