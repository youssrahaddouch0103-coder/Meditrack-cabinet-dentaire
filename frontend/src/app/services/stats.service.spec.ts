import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StatsService } from './stats.service';

describe('StatsService', () => {
  it('demande l’activité pour la période choisie', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(StatsService);
    const http = TestBed.inject(HttpTestingController);
    service.activity('mois').subscribe();
    const req = http.expectOne((r) => r.url === '/api/stats/activity');
    expect(req.request.params.get('period')).toBe('mois');
    req.flush({ period: 'mois', from: '', totals: {}, series: [] });
    http.verify();
  });
});
