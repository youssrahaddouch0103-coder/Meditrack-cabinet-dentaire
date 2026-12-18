import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminPatientDetailComponent } from './admin-patient-detail.component';
import { PatientService } from '../../../services/patient.service';
import { AuthService } from '../../../services/auth.service';
import { ConsultationService } from '../../../services/consultation.service';

const teeth = [11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28, 31, 32, 33, 34, 35, 36, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48]
  .map((number) => ({ number, status: 'non-renseigne' }));
const patient = {
  id: 'p1', fileNumber: 'P-000007', firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01',
  phone: '0600000000', allergies: ['Pénicilline'], medicalHistory: [], ongoingTreatments: ['Anticoagulant'],
  odontogram: teeth, createdAt: '2026-12-05', updatedAt: '2026-12-05'
};

const consultations = [{
  id: 'c1', appointment: 'a1', patient: 'p1', date: '2026-12-17', start: '09:30',
  dentist: { id: 'd1', firstName: 'Tarik', lastName: '', title: 'Dr' },
  reason: 'Douleur molaire', examination: 'Carie profonde sur la 36', diagnosis: 'Pulpite de la 36', notes: '',
  createdAt: '2026-12-17', updatedAt: '2026-12-17'
}];
let listForPatient: jasmine.Spy;

function setup(role: 'dentiste' | 'assistant', result: any = of(patient), update: any = jasmine.createSpy('update')) {
  listForPatient = jasmine.createSpy('listForPatient').and.returnValue(of(consultations));
  TestBed.configureTestingModule({
    imports: [AdminPatientDetailComponent],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'p1' }) } } },
      { provide: PatientService, useValue: { get: () => result, update, getAccount: () => of(null), linkAccount: () => of(null), unlinkAccount: () => of(null) } },
      { provide: AuthService, useValue: { hasRole: (...roles: string[]) => roles.includes(role) } },
      { provide: ConsultationService, useValue: { listForPatient } }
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

  it("affiche les comptes-rendus de consultation à l'ouverture de l'onglet", () => {
    const fixture = setup('assistant');
    expect(listForPatient).not.toHaveBeenCalled();
    fixture.componentInstance.selectTab('consultations');
    fixture.detectChanges();
    expect(listForPatient).toHaveBeenCalledOnceWith('p1');
    const card = fixture.nativeElement.querySelector('.consultation');
    expect(card.textContent).toContain('17/12/2026 à 09:30');
    expect(card.textContent).toContain('Dr Tarik');
    expect(card.querySelector('.diagnosis').textContent).toContain('Pulpite de la 36');
    expect(card.textContent).not.toContain('Notes');
    fixture.componentInstance.selectTab('historique');
    fixture.componentInstance.selectTab('consultations');
    expect(listForPatient).toHaveBeenCalledTimes(1);
  });

  it('affiche un message clair pour un dossier introuvable', () => {
    const fixture = setup('dentiste', throwError(() => ({ status: 404 })));
    expect(fixture.nativeElement.textContent).toContain('Ce dossier patient est introuvable.');
  });

  it('propose « Modifier » au dentiste seulement', () => {
    for (const [role, visible] of [['dentiste', true], ['assistant', false]] as const) {
      TestBed.resetTestingModule();
      const fixture = setup(role);
      fixture.componentInstance.tab = 'medical';
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.edit-btn') !== null).toBe(visible);
    }
  });

  it('envoie une entrée par ligne, sans les lignes vides, et affiche le dossier mis à jour', () => {
    const updated = { ...patient, allergies: ['Latex', 'Iode'] };
    const update = jasmine.createSpy('update').and.returnValue(of(updated));
    const fixture = setup('dentiste', of(patient), update);
    const component = fixture.componentInstance;
    component.startEdit(patient as any);
    component.draft.allergies = 'Latex\n\n  Iode  ';
    component.draft.medicalHistory = '';
    component.saveMedical(patient as any);
    fixture.detectChanges();
    expect(update).toHaveBeenCalledWith('p1', {
      medicalHistory: [], allergies: ['Latex', 'Iode'], ongoingTreatments: ['Anticoagulant']
    });
    expect(component.editing).toBeFalse();
    expect(fixture.nativeElement.querySelector('.allergy-alert').textContent).toContain('Latex, Iode');
    expect(fixture.nativeElement.textContent).toContain('Dossier mis à jour.');
  });

  it('refuse une entrée trop longue sans appeler l\'API', () => {
    const update = jasmine.createSpy('update');
    const fixture = setup('dentiste', of(patient), update);
    const component = fixture.componentInstance;
    component.startEdit(patient as any);
    component.draft.allergies = 'x'.repeat(301);
    component.saveMedical(patient as any);
    expect(update).not.toHaveBeenCalled();
    expect(component.formError).toContain('300 caractères');
  });

  it('modifie l\'état d\'une dent choisie', () => {
    const update = jasmine.createSpy('update').and.returnValue(of(patient));
    const fixture = setup('dentiste', of(patient), update);
    const component = fixture.componentInstance;
    component.selectTooth({ number: 16, status: 'non-renseigne' });
    component.selectedStatus = 'carie';
    component.saveTooth(patient as any);
    expect(update).toHaveBeenCalledWith('p1', { odontogram: [{ number: 16, status: 'carie' }] });
    expect(component.selectedTooth).toBeUndefined();
  });

  it('ne laisse pas un(e) assistant(e) choisir une dent', () => {
    const fixture = setup('assistant');
    fixture.componentInstance.selectTooth({ number: 16, status: 'non-renseigne' });
    expect(fixture.componentInstance.selectedTooth).toBeUndefined();
  });

  it('affiche un message clair si la modification est refusée', () => {
    const update = jasmine.createSpy('update').and.returnValue(throwError(() => ({ status: 403 })));
    const fixture = setup('dentiste', of(patient), update);
    const component = fixture.componentInstance;
    component.startEdit(patient as any);
    component.saveMedical(patient as any);
    expect(component.formError).toBe('Seul un dentiste peut modifier le dossier.');
    expect(component.saving).toBeFalse();
  });

  it('liste l\'historique : qui, quand et quelles rubriques, du plus récent au plus ancien', () => {
    const withHistory = {
      ...patient,
      createdBy: { id: 'u1', firstName: 'Youness', lastName: 'Kâa', title: 'Dr' },
      history: [
        { at: '2026-12-06T09:00:00.000Z', by: { id: 'u1', firstName: 'Youness', lastName: 'Kâa', title: 'Dr' }, fields: ['allergies'] },
        { at: '2026-12-06T10:00:00.000Z', by: { id: 'u2', firstName: 'Tarik', lastName: 'Alami' }, fields: ['dent 16', 'ongoingTreatments'] }
      ]
    };
    const fixture = setup('assistant', of(withHistory));
    fixture.componentInstance.tab = 'historique';
    fixture.detectChanges();
    const items = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.history li'));
    expect(items.length).toBe(3);
    expect(items[0].textContent).toContain('Dr Tarik Alami');
    expect(items[0].textContent).toContain('Dent 16, Traitements en cours');
    expect(items[1].textContent).toContain('Allergies');
    expect(items[2].textContent).toContain('Création du dossier');
  });
});
