import { TestBed } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { of } from 'rxjs';
import { TreatmentPlan } from '../../../../models/treatment-plan.model';
import { TreatmentPlanService } from '../../../../services/treatment-plan.service';
import { TreatmentPlansComponent } from './treatment-plans.component';

const plan: TreatmentPlan = {
  id: 'plan1', status: 'propose', version: 0, totalCents: 37035,
  createdAt: '2026-12-17', updatedAt: '2026-12-17',
  items: [{ tooth: 36, procedure: 'Couronne', sessions: 3, rateCents: 12345, amountCents: 37035 }]
};

describe('TreatmentPlansComponent', () => {
  it('calcule le total, transmet les centimes et envoie la version à la clôture du devis', () => {
    const service = jasmine.createSpyObj<TreatmentPlanService>('TreatmentPlanService', ['list', 'create', 'update']);
    service.list.and.returnValue(of([]));
    service.create.and.returnValue(of(plan));
    service.update.and.returnValue(of({ ...plan, version: 1, status: 'accepte' }));
    TestBed.configureTestingModule({
      imports: [TreatmentPlansComponent], providers: [{ provide: TreatmentPlanService, useValue: service }]
    });
    const fixture = TestBed.createComponent(TreatmentPlansComponent);
    fixture.componentRef.setInput('patientId', 'patient1');
    fixture.componentRef.setInput('toothNumbers', [36]);
    fixture.detectChanges();

    const control = fixture.componentInstance;
    const valid = { invalid: false } as NgForm;
    control.open();
    control.draft[0] = { tooth: 36, procedure: 'Couronne', sessions: 3, rate: '123,45' };
    expect(control.totalCents).toBe(37035);
    control.save(valid);
    const submitted = [{ tooth: 36, procedure: 'Couronne', sessions: 3, rateCents: 12345 }];
    expect(service.create).toHaveBeenCalledOnceWith('patient1', submitted);

    control.open(control.plans[0]);
    control.status = 'accepte';
    control.save(valid);
    expect(service.update).toHaveBeenCalledOnceWith('patient1', 'plan1', submitted, 'accepte', 0);
    expect(control.plans[0].status).toBe('accepte');
  });
});
