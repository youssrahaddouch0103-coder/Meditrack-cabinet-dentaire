import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MyRecordComponent } from './my-record.component';
import { PatientService } from '../../services/patient.service';
import { AuthService } from '../../services/auth.service';

const patient = {
  id: 'p1', fileNumber: 'P-000007', firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01',
  phone: '0600000000', allergies: ['Pénicilline'], medicalHistory: ['Diabète'], ongoingTreatments: [],
  odontogram: [{ number: 11, status: 'carie' }, { number: 12, status: 'non-renseigne' }],
  history: [], createdAt: '', updatedAt: ''
};

function setup(service: Partial<PatientService>) {
  const auth = jasmine.createSpyObj<AuthService>('AuthService', ['logout']);
  TestBed.configureTestingModule({
    imports: [MyRecordComponent],
    providers: [provideRouter([]), { provide: PatientService, useValue: service }, { provide: AuthService, useValue: auth }]
  });
  const fixture = TestBed.createComponent(MyRecordComponent);
  fixture.detectChanges();
  return { fixture, auth };
}

describe('MyRecordComponent (espace patient)', () => {
  it('affiche son dossier en lecture seule, allergies en évidence', () => {
    const { fixture } = setup({ getMine: () => of(patient as any) });
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('P-000007');
    expect(el.querySelector('.allergy-alert')?.textContent).toContain('Pénicilline');
    expect(el.textContent).toContain('Consultation seule');
    expect(el.querySelectorAll('input, textarea, select').length).toBe(0);
  });

  it("ne liste que les dents examinées", () => {
    const { fixture } = setup({ getMine: () => of(patient as any) });
    const teeth = fixture.nativeElement.querySelectorAll('.teeth li');
    expect(teeth.length).toBe(1);
    expect(teeth[0].textContent).toContain('Carie');
  });

  it("explique quoi faire tant que le dossier n'est pas rattaché", () => {
    const { fixture } = setup({ getMine: () => throwError(() => ({ status: 404 })) });
    expect(fixture.nativeElement.textContent).toContain('Demandez au cabinet de le rattacher');
  });

  it('télécharge la fiche en PDF', () => {
    const pdf = new Blob(['%PDF-'], { type: 'application/pdf' });
    const download = jasmine.createSpy('downloadMinePdf').and.returnValue(of(pdf));
    const { fixture } = setup({ getMine: () => of(patient as any), downloadMinePdf: download });
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    fixture.componentInstance.downloadPdf();
    expect(download).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(fixture.componentInstance.downloading).toBeFalse();
  });

  it('signale un échec du PDF', () => {
    const { fixture } = setup({ getMine: () => of(patient as any), downloadMinePdf: () => throwError(() => new Error('500')) });
    fixture.componentInstance.downloadPdf();
    expect(fixture.componentInstance.pdfError).toContain('PDF');
  });

  it('se déconnecte et revient au site', () => {
    const { fixture, auth } = setup({ getMine: () => of(patient as any) });
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl');
    fixture.componentInstance.logout();
    expect(auth.logout).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });
});
