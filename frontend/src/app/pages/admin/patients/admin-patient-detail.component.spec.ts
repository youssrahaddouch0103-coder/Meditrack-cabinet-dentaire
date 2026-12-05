import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminPatientDetailComponent } from './admin-patient-detail.component';
import { PatientService } from '../../../services/patient.service';
import { AuthService } from '../../../services/auth.service';

const teeth = [11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28, 31, 32, 33, 34, 35, 36, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48]
  .map((number) => ({ number, status: 'non-renseigne' }));
const patient = {
  id: 'p1', fileNumber: 'P-000007', firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01',
  phone: '0600000000', allergies: ['Pénicilline'], medicalHistory: [], ongoingTreatments: ['Anticoagulant'],
  odontogram: teeth, createdAt: '2026-12-05', updatedAt: '2026-12-05'
};

function setup(role: 'dentiste' | 'assistant', result: any = of(patient)) {
  TestBed.configureTestingModule({
    imports: [AdminPatientDetailComponent],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'p1' }) } } },
      { provide: PatientService, useValue: { get: () => result } },
      { provide: AuthService, useValue: { hasRole: (...roles: string[]) => roles.includes(role) } }
    ]
  });
  const fixture = TestBed.createComponent(AdminPatientDetailComponent);
  fixture.detectChanges();
  return fixture;
}

describe('AdminPatientDetailComponent', () => {
  it('affiche le dossier et met les allergies en évidence', () => {
    const fixture = setup('dentiste');
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('P-000007');
    expect(fixture.nativeElement.querySelector('.allergy-alert').textContent).toContain('Pénicilline');
    expect(fixture.nativeElement.querySelector('.readonly-badge')).toBeNull();
  });

  it('indique la lecture seule à un(e) assistant(e)', () => {
    const fixture = setup('assistant');
    expect(fixture.nativeElement.querySelector('.readonly-badge')).not.toBeNull();
  });

  it('range les 32 dents en deux arcades, vues par le praticien', () => {
    const fixture = setup('dentiste');
    const rows = fixture.componentInstance.teethRows(teeth);
    expect(rows[0].map((t) => t.number).slice(0, 9)).toEqual([18, 17, 16, 15, 14, 13, 12, 11, 21]);
    expect(rows[1].map((t) => t.number).slice(7, 9)).toEqual([41, 31]);
    fixture.componentInstance.tab = 'dents';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.tooth').length).toBe(32);
  });

  it('affiche un message clair pour un dossier introuvable', () => {
    const fixture = setup('dentiste', throwError(() => ({ status: 404 })));
    expect(fixture.nativeElement.textContent).toContain('Ce dossier patient est introuvable.');
  });
});
