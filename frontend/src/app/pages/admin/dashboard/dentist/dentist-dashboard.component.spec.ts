import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { DentistDashboardComponent } from './dentist-dashboard.component';
import { StatsService } from '../../../../services/stats.service';
import { ActivityStats } from '../../../../models/activity.model';

const weekly: ActivityStats = {
  period: 'semaine', from: '2029-11-26',
  totals: { total: 8, consultations: 5, upcoming: 2, cancelled: 1, cancellationRate: 12.5, todayRemaining: 1 },
  series: [
    { key: '2030-01-07', total: 2, consultations: 2, upcoming: 0, cancelled: 0 },
    { key: '2030-01-14', total: 6, consultations: 3, upcoming: 2, cancelled: 1 }
  ]
};

describe('DentistDashboardComponent', () => {
  let fixture: ComponentFixture<DentistDashboardComponent>;
  let service: jasmine.SpyObj<StatsService>;

  beforeEach(() => {
    service = jasmine.createSpyObj<StatsService>('StatsService', ['activity']);
    TestBed.configureTestingModule({
      imports: [DentistDashboardComponent],
      providers: [provideRouter([]), { provide: StatsService, useValue: service }]
    });
  });

  it('affiche les chiffres clés et une barre par semaine', () => {
    service.activity.and.returnValue(of(weekly));
    fixture = TestBed.createComponent(DentistDashboardComponent);
    fixture.detectChanges();
    const values = [...fixture.nativeElement.querySelectorAll('.kpi .value')].map((e: Element) => e.textContent!.trim());
    expect(values).toEqual(['8', '5', '12,5 %', '1']);
    const bars = fixture.nativeElement.querySelectorAll('.bar');
    expect(bars.length).toBe(2);
    expect(bars[1].style.height).toBe('100%');
    expect(bars[0].style.height).toContain('33.3');
    expect(bars[1].getAttribute('title')).toContain('1 annulés');
    expect(service.activity).toHaveBeenCalledWith('semaine');
  });

  it('passe à la vue par mois', () => {
    service.activity.and.returnValue(of(weekly));
    fixture = TestBed.createComponent(DentistDashboardComponent);
    fixture.detectChanges();
    service.activity.and.returnValue(of({ ...weekly, period: 'mois', series: [{ key: '2030-01-01', total: 8, consultations: 5, upcoming: 2, cancelled: 1 }] }));
    fixture.componentInstance.setPeriod('mois');
    fixture.detectChanges();
    expect(service.activity).toHaveBeenCalledWith('mois');
    expect(fixture.nativeElement.querySelectorAll('.bar').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.bar-label').textContent).toContain('janv');
    fixture.componentInstance.setPeriod('mois');
    expect(service.activity).toHaveBeenCalledTimes(2);
  });

  it('indique une période vide et une erreur de chargement', () => {
    service.activity.and.returnValue(of({ ...weekly, totals: { ...weekly.totals, total: 0 }, series: [] }));
    fixture = TestBed.createComponent(DentistDashboardComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucun rendez-vous sur la période');
    service.activity.and.returnValue(throwError(() => new Error('réseau')));
    fixture.componentInstance.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger votre activité');
  });
});
