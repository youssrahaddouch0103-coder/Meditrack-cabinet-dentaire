import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AppointmentService } from './appointment.service';

describe('AppointmentService', () => {
  let service: AppointmentService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AppointmentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('charge les dentistes et les rendez-vous du patient', () => {
    let dentists = -1;
    let mine = -1;
    service.dentists().subscribe((d) => (dentists = d.length));
    service.mine().subscribe((m) => (mine = m.length));
    http.expectOne('/api/availability/dentists').flush({ dentists: [{ id: 'd1' }] });
    http.expectOne('/api/appointments/mine').flush({ appointments: [] });
    expect(dentists).toBe(1);
    expect(mine).toBe(0);
  });

  it('réserve un créneau, avec le motif seulement s’il est rempli', () => {
    service.book('d1', '2030-01-07', '09:00', '  ').subscribe();
    expect(http.expectOne('/api/appointments').request.body).toEqual({ dentist: 'd1', date: '2030-01-07', start: '09:00' });
    service.book('d1', '2030-01-07', '09:30', ' Douleur ').subscribe();
    const req = http.expectOne('/api/appointments');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ dentist: 'd1', date: '2030-01-07', start: '09:30', reason: 'Douleur' });
    req.flush({ appointment: { id: 'a1' } });
  });
});
