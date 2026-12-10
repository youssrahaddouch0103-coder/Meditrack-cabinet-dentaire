import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminAvailabilityComponent } from './admin-availability.component';
import { AvailabilityService } from '../../../services/availability.service';
import { Availability } from '../../../models/availability.model';

const config = (extra: Partial<Availability> = {}): Availability => ({
  dentist: 'd1',
  slotDuration: 30,
  weekly: [{ day: 1, start: '09:00', end: '12:00' }],
  closedDays: [{ date: '2030-01-07', reason: 'Congé' }],
  ...extra
});

const preview = {
  slotDuration: 30, from: '2030-01-06', to: '2030-01-07',
  days: [
    { date: '2030-01-06', closed: false, slots: [{ start: '09:00', end: '09:30' }, { start: '09:30', end: '10:00' }] },
    { date: '2030-01-07', closed: true, reason: 'Congé', slots: [] }
  ]
};

describe('AdminAvailabilityComponent', () => {
  let fixture: ComponentFixture<AdminAvailabilityComponent>;
  let component: AdminAvailabilityComponent;
  let service: jasmine.SpyObj<AvailabilityService>;

  function create(initial: Availability = config()) {
    service.getMine.and.returnValue(of(initial));
    fixture = TestBed.createComponent(AdminAvailabilityComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<AvailabilityService>('AvailabilityService', ['getMine', 'saveMine', 'slots']);
    service.slots.and.returnValue(of(preview));
    TestBed.configureTestingModule({
      imports: [AdminAvailabilityComponent],
      providers: [{ provide: AvailabilityService, useValue: service }]
    });
  });

  it('affiche la semaine type, les jours fermés et l’aperçu des créneaux', () => {
    create();
    const text: string = fixture.nativeElement.textContent;
    const rows = fixture.nativeElement.querySelectorAll('.day-row');
    expect(rows.length).toBe(7);
    expect(rows[0].querySelectorAll('.range').length).toBe(1);
    expect(rows[1].textContent).toContain('Fermé');
    expect(text).toContain('Congé');
    expect(service.slots).toHaveBeenCalledWith('d1');
    expect(text).toContain('2 créneaux');
  });

  it('signale les plages qui se chevauchent et bloque l’enregistrement', () => {
    create();
    component.weekly.push({ day: 1, start: '11:00', end: '13:00' });
    component.changed();
    fixture.detectChanges();
    expect(component.errors[0]).toContain('se chevauchent');
    const save: HTMLButtonElement = fixture.nativeElement.querySelector('.btn.primary');
    expect(save.disabled).toBeTrue();
  });

  it('refuse une plage plus courte qu’un créneau', () => {
    create();
    component.slotDuration = 60;
    component.weekly[0].end = '09:30';
    component.changed();
    expect(component.errors.length).toBe(1);
    expect(component.errors[0]).toContain('au moins un créneau');
  });

  it('ajoute des plages et des jours fermés sans doublon', () => {
    create(config({ weekly: [], closedDays: [] }));
    component.addRange(2);
    component.addRange(2);
    expect(component.rangesOf(2)).toEqual([{ day: 2, start: '09:00', end: '12:00' }, { day: 2, start: '14:00', end: '18:00' }]);
    component.newClosedDate = '2030-02-01';
    component.addClosedDay();
    component.newClosedDate = '2030-02-01';
    component.addClosedDay();
    expect(component.closedDays.length).toBe(1);
    component.removeClosedDay(component.closedDays[0]);
    component.removeRange(component.rangesOf(2)[0]);
    expect(component.closedDays.length).toBe(0);
    expect(component.rangesOf(2).length).toBe(1);
  });

  it('enregistre puis rafraîchit l’aperçu', () => {
    create(config({ weekly: [] }));
    expect(service.slots).not.toHaveBeenCalled();
    component.addRange(3);
    service.saveMine.and.returnValue(of(config({ weekly: [{ day: 3, start: '09:00', end: '12:00' }] })));
    component.save();
    expect(service.saveMine).toHaveBeenCalledWith(jasmine.objectContaining({ slotDuration: 30 }));
    expect(component.savedMessage).toContain('enregistrées');
    expect(service.slots).toHaveBeenCalledWith('d1');
  });

  it('affiche les erreurs renvoyées par l’API', () => {
    create();
    service.saveMine.and.returnValue(throwError(() => ({ error: { details: [{ message: 'Les plages du lundi se chevauchent' }] } })));
    component.save();
    expect(component.saveErrors).toEqual(['Les plages du lundi se chevauchent']);
    expect(component.saving).toBeFalse();
  });

  it('signale un échec de chargement', () => {
    service.getMine.and.returnValue(throwError(() => new Error('réseau')));
    fixture = TestBed.createComponent(AdminAvailabilityComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger vos disponibilités');
  });
});
