import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ConsultationService } from './consultation.service';

const FIELDS = { reason: 'Douleur', examination: 'Carie 36', diagnosis: 'Pulpite', notes: '' };

describe('ConsultationService', () => {
  let service: ConsultationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ConsultationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('charge le rendez-vous et son compte-rendu', () => {
    let empty = false;
    service.forAppointment('a1').subscribe((res) => (empty = res.consultation === null));
    http.expectOne('/api/consultations/appointment/a1').flush({ appointment: { id: 'a1' }, consultation: null });
    expect(empty).toBeTrue();
  });

  it('crée le compte-rendu avec le rendez-vous', () => {
    service.create('a1', FIELDS).subscribe();
    const req = http.expectOne('/api/consultations');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ appointmentId: 'a1', ...FIELDS });
    req.flush({ consultation: { id: 'c1' } });
  });

  it('modifie le compte-rendu', () => {
    service.update('c1', { notes: 'Revoir' }).subscribe();
    const req = http.expectOne('/api/consultations/c1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ notes: 'Revoir' });
    req.flush({ consultation: { id: 'c1' } });
  });

  it('liste les comptes-rendus d’un dossier', () => {
    let count = -1;
    service.listForPatient('p1').subscribe((list) => (count = list.length));
    http.expectOne('/api/patients/p1/consultations').flush({ consultations: [{ id: 'c1' }, { id: 'c2' }] });
    expect(count).toBe(2);
  });
});
