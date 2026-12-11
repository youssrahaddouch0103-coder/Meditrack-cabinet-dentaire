import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AvailabilityService } from './availability.service';

describe('AvailabilityService', () => {
  let service: AvailabilityService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AvailabilityService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lit et enregistre les disponibilités du dentiste connecté', () => {
    let saved: unknown;
    service.getMine().subscribe();
    http.expectOne('/api/availability/me').flush({ availability: { dentist: 'd1', slotDuration: 30, weekly: [], closedDays: [] } });
    const changes = { slotDuration: 20, weekly: [{ day: 1, start: '09:00', end: '12:00' }], closedDays: [] };
    service.saveMine(changes).subscribe((a) => (saved = a));
    const req = http.expectOne('/api/availability/me');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(changes);
    req.flush({ availability: { dentist: 'd1', ...changes } });
    expect((saved as { slotDuration: number }).slotDuration).toBe(20);
  });

  it('demande les créneaux libres d’un dentiste, avec la période si elle est donnée', () => {
    service.slots('d1').subscribe();
    const first = http.expectOne((r) => r.url === '/api/availability/d1/slots');
    expect(first.request.params.keys()).toEqual([]);
    first.flush({ slotDuration: 30, from: '', to: '', days: [] });
    service.slots('d1', '2030-01-01', '2030-01-07').subscribe();
    const second = http.expectOne((r) => r.url === '/api/availability/d1/slots');
    expect(second.request.params.get('from')).toBe('2030-01-01');
    expect(second.request.params.get('to')).toBe('2030-01-07');
    second.flush({ slotDuration: 30, from: '', to: '', days: [] });
  });
});
