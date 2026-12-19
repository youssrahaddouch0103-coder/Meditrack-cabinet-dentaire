import { TestBed } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { of } from 'rxjs';
import { Prescription } from '../../../../models/prescription.model';
import { PrescriptionService } from '../../../../services/prescription.service';
import { PrescriptionsComponent } from './prescriptions.component';

const prescription: Prescription = {
  id: 'ord1',
  number: 'ORD-2026-00001',
  verificationCode: '0123456789abcdef0123456789abcdef',
  issuedAt: '2026-12-19T12:00:00.000Z',
  dentist: { id: 'd1', firstName: 'Youness', lastName: 'Kâa', title: 'Dr' },
  items: [{ medication: 'Amoxicilline 1g', dosage: '1 cp matin et soir', duration: '6 jours' }],
  notes: 'Pendant les repas',
  createdAt: '2026-12-19T12:00:00.000Z'
};

describe('PrescriptionsComponent', () => {
  it('crée une ordonnance et télécharge le PDF', () => {
    const service = jasmine.createSpyObj<PrescriptionService>('PrescriptionService', ['list', 'create', 'downloadPdf']);
    service.list.and.returnValue(of([]));
    service.create.and.returnValue(of(prescription));
    service.downloadPdf.and.returnValue(of(new Blob(['%PDF-'], { type: 'application/pdf' })));

    TestBed.configureTestingModule({
      imports: [PrescriptionsComponent],
      providers: [{ provide: PrescriptionService, useValue: service }]
    });
    const fixture = TestBed.createComponent(PrescriptionsComponent);
    fixture.componentRef.setInput('patientId', 'patient1');
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.open();
    component.draft[0] = {
      medication: ' Amoxicilline 1g ',
      dosage: '1 cp matin et soir',
      duration: '6 jours'
    };
    component.notes = 'Pendant les repas';
    component.save({ invalid: false } as NgForm);

    expect(service.create).toHaveBeenCalledOnceWith('patient1', {
      items: [{ medication: 'Amoxicilline 1g', dosage: '1 cp matin et soir', duration: '6 jours' }],
      notes: 'Pendant les repas'
    });
    expect(component.prescriptions).toEqual([prescription]);
    expect(component.savedMessage).toContain('ORD-2026-00001');

    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    component.download(prescription);
    expect(service.downloadPdf).toHaveBeenCalledOnceWith('patient1', 'ord1');
    expect(click).toHaveBeenCalled();
  });

  it('masque la création en lecture seule (assistant)', () => {
    const service = jasmine.createSpyObj<PrescriptionService>('PrescriptionService', ['list', 'create', 'downloadPdf']);
    service.list.and.returnValue(of([prescription]));

    TestBed.configureTestingModule({
      imports: [PrescriptionsComponent],
      providers: [{ provide: PrescriptionService, useValue: service }]
    });
    const fixture = TestBed.createComponent(PrescriptionsComponent);
    fixture.componentRef.setInput('patientId', 'patient1');
    fixture.componentRef.setInput('readOnly', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('Nouvelle ordonnance');
    expect(fixture.nativeElement.textContent).toContain('ORD-2026-00001');
  });
});
