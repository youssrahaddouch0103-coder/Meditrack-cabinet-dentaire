import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PatientService } from './patient.service';

describe('PatientService', () => {
  let service: PatientService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PatientService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('demande la page voulue sans paramètre de recherche vide', () => {
    service.list('  ', 2).subscribe();
    const req = http.expectOne((r) => r.url === '/api/patients');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('10');
    expect(req.request.params.has('search')).toBeFalse();
    req.flush({ patients: [], page: 2, limit: 10, total: 0, pages: 1 });
  });

  it('transmet la recherche nettoyée', () => {
    service.list(' P-000012 ').subscribe();
    const req = http.expectOne((r) => r.url === '/api/patients');
    expect(req.request.params.get('search')).toBe('P-000012');
    req.flush({ patients: [], page: 1, limit: 10, total: 0, pages: 1 });
  });

  it('renvoie le dossier contenu dans la réponse', () => {
    let fileNumber: string | undefined;
    service.get('abc').subscribe((p) => (fileNumber = p.fileNumber));
    http.expectOne('/api/patients/abc').flush({ patient: { id: 'abc', fileNumber: 'P-000001' } });
    expect(fileNumber).toBe('P-000001');
  });

  it('envoie les modifications en PUT et renvoie le dossier mis à jour', () => {
    let allergies: string[] | undefined;
    service.update('abc', { allergies: ['Latex'] }).subscribe((p) => (allergies = p.allergies));
    const req = http.expectOne('/api/patients/abc');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ allergies: ['Latex'] });
    req.flush({ patient: { id: 'abc', allergies: ['Latex'] } });
    expect(allergies).toEqual(['Latex']);
  });

  it('rattache un compte patient par e-mail', () => {
    service.linkAccount('p1', 'sara@example.com').subscribe();
    const req = http.expectOne('/api/patients/p1/account');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ email: 'sara@example.com' });
    req.flush({ account: { id: 'u1' } });
  });

  it('demande son propre dossier et le PDF en binaire', () => {
    service.getMine().subscribe();
    http.expectOne('/api/me/dossier').flush({ patient: { id: 'p1' } });
    service.downloadMinePdf().subscribe();
    const req = http.expectOne('/api/me/dossier/pdf');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob());
  });
});
