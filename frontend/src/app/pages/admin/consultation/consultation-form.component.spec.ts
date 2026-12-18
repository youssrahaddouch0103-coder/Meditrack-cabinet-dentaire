import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ConsultationFormComponent } from './consultation-form.component';
import { ConsultationService } from '../../../services/consultation.service';
import { Consultation, ConsultationAppointment } from '../../../models/consultation.model';

const appointment = (extra: Partial<ConsultationAppointment> = {}): ConsultationAppointment => ({
  id: 'a1', date: '2026-12-17', start: '09:30', end: '10:00', status: 'confirme', reason: 'Douleur molaire',
  patient: { firstName: 'Sara', lastName: 'Alaoui' }, patientRecord: 'p1', ...extra
});
const saved: Consultation = {
  id: 'c1', appointment: 'a1', patient: 'p1', dentist: 'd1', date: '2026-12-17', start: '09:30',
  reason: 'Douleur molaire', examination: 'Carie 36', diagnosis: 'Pulpite de la 36', notes: '',
  createdAt: '2026-12-17T10:00:00Z', updatedAt: '2026-12-17T10:00:00Z'
};

describe('ConsultationFormComponent', () => {
  let service: jasmine.SpyObj<ConsultationService>;

  function setup(response: any) {
    service = jasmine.createSpyObj<ConsultationService>('ConsultationService', ['forAppointment', 'create', 'update']);
    service.forAppointment.and.returnValue(response);
    TestBed.configureTestingModule({
      imports: [ConsultationFormComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'a1' }) } } },
        { provide: ConsultationService, useValue: service }
      ]
    });
    const fixture = TestBed.createComponent(ConsultationFormComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('pré-remplit le motif du rendez-vous et crée le compte-rendu', () => {
    const fixture = setup(of({ appointment: appointment(), consultation: null }));
    const c = fixture.componentInstance;
    expect(service.forAppointment).toHaveBeenCalledWith('a1');
    expect(fixture.nativeElement.textContent).toContain('Sara Alaoui');
    expect(c.draft.reason).toBe('Douleur molaire');
    expect(fixture.nativeElement.querySelector('a.btn-secondary').getAttribute('href')).toBe('/admin/patients/p1');

    c.draft.diagnosis = '  ';
    c.save(c.appointment!);
    expect(service.create).not.toHaveBeenCalled();
    expect(c.formError).toContain('diagnostic');

    service.create.and.returnValue(of(saved));
    c.draft = { reason: 'Douleur molaire', examination: ' Carie 36 ', diagnosis: 'Pulpite de la 36', notes: '' };
    c.save(c.appointment!);
    expect(service.create).toHaveBeenCalledWith('a1', { reason: 'Douleur molaire', examination: 'Carie 36', diagnosis: 'Pulpite de la 36', notes: '' });
    expect(c.consultation).toEqual(saved);
    expect(c.successMessage).toContain('dossier du patient');
  });

  it('modifie un compte-rendu existant', () => {
    const fixture = setup(of({ appointment: appointment(), consultation: saved }));
    const c = fixture.componentInstance;
    expect(c.draft.diagnosis).toBe('Pulpite de la 36');
    service.update.and.returnValue(of({ ...saved, notes: 'Revoir dans 15 jours' }));
    c.draft.notes = 'Revoir dans 15 jours';
    c.save(c.appointment!);
    expect(service.update).toHaveBeenCalledWith('c1', jasmine.objectContaining({ notes: 'Revoir dans 15 jours' }));
    expect(c.successMessage).toBe('Compte-rendu mis à jour.');
  });

  it("explique pourquoi la saisie est impossible", () => {
    const fixture = setup(of({ appointment: appointment({ patientRecord: null }), consultation: null }));
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain("n'est rattaché à aucun dossier");

    const c = fixture.componentInstance;
    expect(c.notStartedYet(appointment({ date: '2999-01-01' }))).toBeTrue();
    expect(c.notStartedYet(appointment({ date: '2000-01-01' }))).toBeFalse();
    expect(c.canEdit(appointment({ status: 'annule' }))).toBeFalse();
  });

  it("affiche l'erreur renvoyée par l'API", () => {
    const fixture = setup(of({ appointment: appointment(), consultation: null }));
    const c = fixture.componentInstance;
    service.create.and.returnValue(throwError(() => ({ status: 409, error: { message: 'Ce rendez-vous a déjà un compte-rendu' } })));
    c.draft.diagnosis = 'Gingivite';
    c.save(c.appointment!);
    expect(c.formError).toBe('Ce rendez-vous a déjà un compte-rendu');
    expect(c.saving).toBeFalse();
  });

  it('signale un rendez-vous introuvable', () => {
    const fixture = setup(throwError(() => ({ status: 404 })));
    expect(fixture.nativeElement.textContent).toContain('Ce rendez-vous est introuvable.');
  });
});
