import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PatientAppointmentsComponent } from './patient-appointments.component';
import { AppointmentService } from '../../../services/appointment.service';
import { AvailabilityService } from '../../../services/availability.service';
import { PatientAppointment } from '../../../models/appointment.model';

const DENTISTS = [
  { id: 'd1', firstName: 'Tarik', lastName: '', title: 'Chirurgien-dentiste', specialty: 'Soins dentaires' },
  { id: 'd2', firstName: 'Nadia', lastName: 'Berrada', title: 'Orthodontiste', specialty: 'Orthodontie' }
];
const slotsFor = (from: string) => ({
  slotDuration: 30, from, to: from,
  days: [
    { date: '2999-01-04', closed: false, slots: [{ start: '09:00', end: '09:30' }, { start: '09:30', end: '10:00' }] },
    { date: '2999-01-10', closed: true, reason: 'Congé', slots: [] }
  ]
});
const future = (extra: Partial<PatientAppointment> = {}): PatientAppointment => ({
  id: 'a1', date: '2999-01-04', start: '10:00', end: '10:30', status: 'confirme', reason: 'Contrôle',
  dentist: { firstName: 'Tarik', lastName: '' }, ...extra
});

describe('PatientAppointmentsComponent', () => {
  let appointments: jasmine.SpyObj<AppointmentService>;
  let availability: jasmine.SpyObj<AvailabilityService>;

  function setup(mine: PatientAppointment[] = []) {
    appointments = jasmine.createSpyObj<AppointmentService>('AppointmentService', ['mine', 'dentists', 'book']);
    availability = jasmine.createSpyObj<AvailabilityService>('AvailabilityService', ['slots']);
    appointments.mine.and.returnValue(of(mine));
    appointments.dentists.and.returnValue(of(DENTISTS));
    availability.slots.and.callFake((_id, from) => of(slotsFor(from || '')));
    TestBed.configureTestingModule({
      imports: [PatientAppointmentsComponent],
      providers: [provideRouter([]), { provide: AppointmentService, useValue: appointments }, { provide: AvailabilityService, useValue: availability }]
    });
    const fixture = TestBed.createComponent(PatientAppointmentsComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('affiche les rendez-vous à venir avec un lien pour annuler ou déplacer', () => {
    const fixture = setup([future(), future({ id: 'a2', status: 'annule' }), future({ id: 'a3', date: '2000-01-01' })]);
    const items = fixture.nativeElement.querySelectorAll('.upcoming li');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('10:00');
    expect(items[0].querySelector('a').getAttribute('href')).toBe('/rendez-vous/a1/annuler');
  });

  it('propose les créneaux libres du premier dentiste, puis ceux du dentiste choisi', () => {
    const fixture = setup();
    const c = fixture.componentInstance;
    expect(availability.slots).toHaveBeenCalledWith('d1', c.today, c.to);
    expect(fixture.nativeElement.querySelectorAll('.slot').length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Fermé (Congé)');

    c.dentistId = 'd2';
    c.selectDentist();
    expect(availability.slots).toHaveBeenCalledWith('d2', c.today, c.to);
    c.shiftWeek(1);
    expect(c.from > c.today).toBeTrue();
    c.shiftWeek(-1);
    expect(c.from).toBe(c.today);
  });

  it('réserve le créneau choisi et recharge la liste', () => {
    const fixture = setup();
    const c = fixture.componentInstance;
    appointments.book.and.returnValue(of(future({ start: '09:30' })));
    (fixture.nativeElement.querySelectorAll('.slot')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.confirm').textContent).toContain('09:30');
    c.reason = 'Douleur';
    c.book();
    expect(appointments.book).toHaveBeenCalledWith('d1', '2999-01-04', '09:30', 'Douleur');
    expect(c.successMessage).toContain('Rendez-vous confirmé');
    expect(appointments.mine).toHaveBeenCalledTimes(2);
  });

  it("affiche le refus de l'API et recharge les créneaux si le créneau vient d'être pris", () => {
    const fixture = setup();
    const c = fixture.componentInstance;
    appointments.book.and.returnValue(throwError(() => ({ status: 409, error: { message: 'Ce créneau vient d’être réservé.' } })));
    c.pick('2999-01-04', { start: '09:00', end: '09:30' });
    const calls = availability.slots.calls.count();
    c.book();
    expect(c.bookError).toBe('Ce créneau vient d’être réservé.');
    expect(availability.slots.calls.count()).toBe(calls + 1);
  });
});
