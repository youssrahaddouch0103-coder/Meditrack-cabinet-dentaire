import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NewPatientFormComponent } from './new-patient-form.component';
import { PatientService } from '../../../../services/patient.service';

describe('NewPatientFormComponent', () => {
  let service: jasmine.SpyObj<PatientService>;
  let router: Router;

  function setup() {
    service = jasmine.createSpyObj<PatientService>('PatientService', ['create']);
    TestBed.configureTestingModule({
      imports: [NewPatientFormComponent],
      providers: [provideRouter([]), { provide: PatientService, useValue: service }]
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    const fixture = TestBed.createComponent(NewPatientFormComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('vérifie les champs obligatoires avant l’envoi', () => {
    const c = setup();
    c.save();
    expect(c.error).toContain('nom et le prénom');
    c.draft = { ...c.draft, lastName: 'Alaoui', firstName: 'Sara', birthDate: '1990-05-01' };
    c.save();
    expect(c.error).toContain('téléphone ou une adresse e-mail');
    c.draft.birthDate = '2999-01-01';
    c.draft.phone = '0612345678';
    c.save();
    expect(c.error).toContain('futur');
    expect(service.create).not.toHaveBeenCalled();
  });

  it('crée le dossier avec une entrée médicale par ligne, puis ouvre le dossier', () => {
    const c = setup();
    service.create.and.returnValue(of({ id: 'p9' } as any));
    c.draft = {
      lastName: ' Alaoui ', firstName: 'Sara', birthDate: '1990-05-01', phone: '0612345678', email: '', address: '',
      allergies: 'Pénicilline\n\n Latex ', medicalHistory: '', ongoingTreatments: ''
    };
    c.save();
    expect(service.create).toHaveBeenCalledWith({
      firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01', phone: '0612345678',
      allergies: ['Pénicilline', 'Latex'], medicalHistory: [], ongoingTreatments: []
    });
    expect(router.navigate).toHaveBeenCalledWith(['/admin/patients', 'p9']);
  });

  it("affiche le premier message d'erreur renvoyé par l'API", () => {
    const c = setup();
    service.create.and.returnValue(throwError(() => ({ status: 400, error: { message: 'Données invalides', details: [{ field: 'phone', message: 'Téléphone invalide' }] } })));
    c.draft = { ...c.draft, lastName: 'A', firstName: 'B', birthDate: '1990-05-01', phone: '12' };
    c.save();
    expect(c.error).toBe('Téléphone invalide');
    expect(c.saving).toBeFalse();
  });
});
