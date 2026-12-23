import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MyRecordComponent } from './my-record.component';
import { PatientService } from '../../services/patient.service';
import { AuthService } from '../../services/auth.service';
import { TreatmentPlanService } from '../../services/treatment-plan.service';
import { PrescriptionService } from '../../services/prescription.service';
import { TreatmentPlan } from '../../models/treatment-plan.model';
import { Prescription } from '../../models/prescription.model';
import { AppointmentService } from '../../services/appointment.service';
import { AvailabilityService } from '../../services/availability.service';

const patient = {
  id: 'p1', fileNumber: 'P-000007', firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01',
  phone: '0600000000', allergies: ['Pénicilline'], medicalHistory: ['Diabète'], ongoingTreatments: [],
  odontogram: [{ number: 11, status: 'carie' }, { number: 12, status: 'non-renseigne' }],
  history: [], createdAt: '', updatedAt: ''
};

function setup(
  service: Partial<PatientService>,
  plans: Partial<TreatmentPlanService> = { listMine: () => of([]) },
  prescriptions: Partial<PrescriptionService> = { listMine: () => of([]) }
) {
  const auth = jasmine.createSpyObj<AuthService>('AuthService', ['logout']);
  TestBed.configureTestingModule({
    imports: [MyRecordComponent],
    providers: [provideRouter([]), { provide: PatientService, useValue: service }, { provide: AuthService, useValue: auth },
      { provide: TreatmentPlanService, useValue: plans }, { provide: PrescriptionService, useValue: prescriptions },
      { provide: AppointmentService, useValue: { mine: () => of([]), dentists: () => of([]) } },
      { provide: AvailabilityService, useValue: { slots: () => of({ slotDuration: 30, from: '', to: '', days: [] }) } }]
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

  it('affiche les actes, le statut et le total d’un devis et télécharge son PDF', () => {
    const plan: TreatmentPlan = {
      id: 'plan1', status: 'accepte', totalCents: 39535, version: 1, createdAt: '2026-12-18', updatedAt: '2026-12-18',
      items: [{ tooth: 36, procedure: 'Couronne', sessions: 1, rateCents: 39535, amountCents: 39535 }]
    };
    const download = jasmine.createSpy('downloadMine').and.returnValue(of(new Blob(['%PDF-'])));
    const { fixture } = setup({ getMine: () => of(patient as any) }, { listMine: () => of([plan]), downloadMine: download });
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('summary')?.textContent).toContain('Accepté');
    expect(element.querySelector('.quote li')?.textContent).toContain('Dent 36 · Couronne');
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    element.querySelector<HTMLButtonElement>('.quote button')?.click();
    expect(download).toHaveBeenCalledOnceWith('plan1');
    expect(click).toHaveBeenCalled();
  });

  it('affiche les ordonnances et télécharge leur PDF', () => {
    const prescription: Prescription = {
      id: 'ord1', number: 'ORD-2026-00001', verificationCode: '0123456789abcdef0123456789abcdef',
      issuedAt: '2026-12-19', dentist: { id: 'd1', firstName: 'Youness', lastName: 'Kâa', title: 'Dr' },
      items: [{ medication: 'Amoxicilline 1g', dosage: '1 cp matin et soir', duration: '6 jours' }],
      notes: 'Pendant les repas', createdAt: '2026-12-19'
    };
    const download = jasmine.createSpy('downloadMine').and.returnValue(of(new Blob(['%PDF-'])));
    const { fixture } = setup(
      { getMine: () => of(patient as any) },
      { listMine: () => of([]) },
      { listMine: () => of([prescription]), downloadMine: download }
    );
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.prescription summary')?.textContent).toContain('ORD-2026-00001');
    expect(element.querySelector('.prescription li')?.textContent).toContain('Amoxicilline 1g');
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    element.querySelector<HTMLButtonElement>('.prescription button')?.click();
    expect(download).toHaveBeenCalledOnceWith('ord1');
    expect(click).toHaveBeenCalled();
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
