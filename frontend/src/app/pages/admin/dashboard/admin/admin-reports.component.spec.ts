import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AdminReportsComponent } from './admin-reports.component';
import { ReportService } from '../../../../services/report.service';

const report = {
  from: '2026-12-01', to: '2026-12-31',
  rows: [
    { slug: 'orthodontie', name: 'Orthodontie', dentists: 1, total: 4, consultations: 2, upcoming: 1, cancelled: 1, cancellationRate: 25 },
    { slug: 'soins', name: 'Soins dentaires', dentists: 1, total: 6, consultations: 5, upcoming: 1, cancelled: 0, cancellationRate: 0 }
  ],
  totals: { dentists: 2, total: 10, consultations: 7, upcoming: 2, cancelled: 1, cancellationRate: 10 }
};

describe('AdminReportsComponent', () => {
  let service: jasmine.SpyObj<ReportService>;

  function setup() {
    service = jasmine.createSpyObj<ReportService>('ReportService', ['specialties', 'specialtiesCsv']);
    TestBed.configureTestingModule({ imports: [AdminReportsComponent], providers: [{ provide: ReportService, useValue: service }] });
    return TestBed.createComponent(AdminReportsComponent);
  }

  it('affiche le rapport du mois en cours par spécialité, avec le total', () => {
    const fixture = setup();
    service.specialties.and.returnValue(of(report as any));
    fixture.detectChanges();
    const [from, to] = service.specialties.calls.mostRecent().args;
    expect(from).toMatch(/^\d{4}-\d{2}-01$/);
    expect(to > from).toBeTrue();
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Orthodontie');
    expect(fixture.nativeElement.querySelector('tfoot').textContent).toContain('10');
  });

  it('recharge sans bornes pour « Depuis le début » et calcule les 3 derniers mois', () => {
    const fixture = setup();
    service.specialties.and.returnValue(of(report as any));
    fixture.detectChanges();
    const c = fixture.componentInstance;
    c.usePreset('all');
    expect(service.specialties).toHaveBeenCalledWith('', '');
    c.usePreset('quarter', new Date(2026, 11, 23));
    expect(service.specialties).toHaveBeenCalledWith('2026-10-01', '2026-12-31');
  });

  it("signale une erreur au lieu d'un tableau vide, et refuse une période inversée", () => {
    const fixture = setup();
    service.specialties.and.returnValue(throwError(() => ({ status: 500 })));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger le rapport');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    const c = fixture.componentInstance;
    service.specialties.calls.reset();
    c.from = '2026-12-31'; c.to = '2026-12-01';
    c.custom();
    expect(c.error).toContain('date de fin');
    expect(service.specialties).not.toHaveBeenCalled();
  });
});
