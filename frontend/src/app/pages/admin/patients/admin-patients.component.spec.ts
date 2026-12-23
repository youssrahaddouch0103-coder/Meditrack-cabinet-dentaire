import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdminPatientsComponent } from './admin-patients.component';
import { PatientService } from '../../../services/patient.service';
import { AuthService } from '../../../services/auth.service';

const page = (lastNames: string[], extra = {}) => ({
  patients: lastNames.map((lastName, i) => ({
    id: String(i), fileNumber: `P-00000${i + 1}`, firstName: 'Test', lastName,
    birthDate: '1990-01-01', phone: '0600000000', allergies: i === 0 ? ['Pénicilline'] : [], updatedAt: ''
  })),
  page: 1, limit: 10, total: lastNames.length, pages: 1, ...extra
});

describe('AdminPatientsComponent', () => {
  let fixture: ComponentFixture<AdminPatientsComponent>;
  let service: jasmine.SpyObj<PatientService>;
  let role = 'dentiste';

  beforeEach(() => {
    role = 'dentiste';
    service = jasmine.createSpyObj<PatientService>('PatientService', ['list']);
    TestBed.configureTestingModule({
      imports: [AdminPatientsComponent],
      providers: [provideRouter([]), { provide: PatientService, useValue: service },
        { provide: AuthService, useValue: { hasRole: (...roles: string[]) => roles.includes(role) } }]
    });
  });

  it('propose « Nouveau dossier » au dentiste seulement, et ouvre le formulaire', () => {
    service.list.and.returnValue(of(page(['Alaoui'])));
    fixture = TestBed.createComponent(AdminPatientsComponent);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.btn-new') as HTMLButtonElement;
    expect(button).not.toBeNull();
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-new-patient-form')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.btn-new')).toBeNull();
  });

  it("n'affiche pas « Nouveau dossier » à l'assistant(e)", () => {
    role = 'assistant';
    service.list.and.returnValue(of(page(['Alaoui'])));
    fixture = TestBed.createComponent(AdminPatientsComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.btn-new')).toBeNull();
  });

  it('affiche les dossiers avec leur numéro et signale les allergies', () => {
    service.list.and.returnValue(of(page(['Alaoui', 'Benali'])));
    fixture = TestBed.createComponent(AdminPatientsComponent);
    fixture.detectChanges();
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('P-000001');
    expect(rows[0].querySelector('.allergy-badge')).not.toBeNull();
    expect(rows[1].querySelector('.allergy-badge')).toBeNull();
  });

  it('relance la recherche après la saisie, en revenant à la page 1', fakeAsync(() => {
    service.list.and.returnValue(of(page(['Alaoui'])));
    fixture = TestBed.createComponent(AdminPatientsComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.search = 'ben';
    component.search$.next('ben');
    tick(300);
    expect(service.list).toHaveBeenCalledWith('ben', 1);
  }));

  it('passe à la page suivante sans dépasser la dernière', () => {
    service.list.and.returnValue(of(page(['Alaoui'], { pages: 2, total: 11 })));
    fixture = TestBed.createComponent(AdminPatientsComponent);
    fixture.detectChanges();
    fixture.componentInstance.goTo(2);
    expect(service.list).toHaveBeenCalledWith('', 2);
    service.list.calls.reset();
    fixture.componentInstance.goTo(0);
    expect(service.list).not.toHaveBeenCalled();
  });

  it('affiche un message si la liste ne peut pas être chargée', () => {
    service.list.and.returnValue(throwError(() => new Error('500')));
    fixture = TestBed.createComponent(AdminPatientsComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger les dossiers patients.');
  });
});
