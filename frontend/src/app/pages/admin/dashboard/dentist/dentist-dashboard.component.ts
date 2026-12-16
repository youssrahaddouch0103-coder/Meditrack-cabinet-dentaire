import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { StatsService } from '../../../../services/stats.service';
import { ActivityBucket, ActivityPeriod, ActivityStats } from '../../../../models/activity.model';

/** Tableau de bord du dentiste : chiffres clés et graphique de son activité par semaine ou par mois. */
@Component({
  selector: 'app-dentist-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="dentist-dashboard">
      <div class="page-header">
        <div>
          <h1 class="page-title">Mon activité</h1>
          <p class="page-subtitle">{{ period === 'mois' ? 'Les 6 derniers mois, le mois en cours compris.' : 'Les 8 dernières semaines, la semaine en cours comprise.' }}</p>
        </div>
        <div class="actions">
          <div class="views" role="group" aria-label="Période">
            <button type="button" [class.active]="period === 'semaine'" (click)="setPeriod('semaine')">Par semaine</button>
            <button type="button" [class.active]="period === 'mois'" (click)="setPeriod('mois')">Par mois</button>
          </div>
          <a routerLink="/admin/agenda" class="btn-agenda">
            <span class="material-symbols-outlined">calendar_view_week</span> Mon agenda
          </a>
        </div>
      </div>

      <div class="banner error" *ngIf="errorMessage">{{ errorMessage }}</div>
      <p class="state" *ngIf="loading">Chargement de l'activité…</p>

      <ng-container *ngIf="stats && !loading">
        <div class="kpis">
          <div class="kpi">
            <span class="label">Rendez-vous</span>
            <span class="value">{{ stats.totals.total }}</span>
            <span class="hint">dont {{ stats.totals.upcoming }} à venir</span>
          </div>
          <div class="kpi kpi-consultations">
            <span class="label">Consultations</span>
            <span class="value">{{ stats.totals.consultations }}</span>
            <span class="hint">rendez-vous honorés</span>
          </div>
          <div class="kpi kpi-cancelled">
            <span class="label">Taux d'annulation</span>
            <span class="value">{{ rateLabel }}</span>
            <span class="hint">{{ stats.totals.cancelled }} annulé{{ stats.totals.cancelled > 1 ? 's' : '' }}</span>
          </div>
          <div class="kpi kpi-today">
            <span class="label">Encore aujourd'hui</span>
            <span class="value">{{ stats.totals.todayRemaining }}</span>
            <span class="hint">rendez-vous à venir</span>
          </div>
        </div>

        <section class="chart-card">
          <div class="chart-head">
            <h2>Rendez-vous {{ period === 'mois' ? 'par mois' : 'par semaine' }}</h2>
            <div class="legend">
              <span><i class="dot consultations"></i>Consultations</span>
              <span><i class="dot upcoming"></i>À venir</span>
              <span><i class="dot cancelled"></i>Annulés</span>
            </div>
          </div>
          <p class="state" *ngIf="stats.totals.total === 0">Aucun rendez-vous sur la période.</p>
          <div class="chart" *ngIf="stats.totals.total > 0" role="img" [attr.aria-label]="chartLabel">
            <div class="bar-col" *ngFor="let b of stats.series">
              <span class="bar-total">{{ b.total || '' }}</span>
              <div class="bar" [style.height.%]="height(b.total)" [attr.title]="tooltip(b)">
                <div class="seg cancelled" [style.flex-grow]="b.cancelled"></div>
                <div class="seg upcoming" [style.flex-grow]="b.upcoming"></div>
                <div class="seg consultations" [style.flex-grow]="b.consultations"></div>
              </div>
              <span class="bar-label">{{ label(b.key) }}</span>
            </div>
          </div>
        </section>
      </ng-container>
    </div>
  `,
  styles: [`
    .dentist-dashboard { display: flex; flex-direction: column; gap: 20px; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
    .page-title { font-size: 1.8rem; font-weight: 800; color: #0f172a; margin: 0 0 6px; }
    .page-subtitle { font-size: 0.95rem; color: #64748b; margin: 0; }
    .actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .views { display: inline-flex; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; }
    .views button { padding: 8px 14px; border: none; background: #fff; color: #334155; font-weight: 600; cursor: pointer; }
    .views button.active { background: #0369a1; color: #fff; }
    .btn-agenda { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 10px; background: #e0f2fe; color: #0369a1; font-weight: 600; text-decoration: none; }
    .banner.error { padding: 12px 16px; border-radius: 12px; background: #fef2f2; color: #b91c1c; }
    .state { color: #64748b; text-align: center; padding: 16px; margin: 0; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
    .kpi { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; border-top: 4px solid #0284c7; }
    .kpi.kpi-consultations { border-top-color: #16a34a; }
    .kpi.kpi-cancelled { border-top-color: #ef4444; }
    .kpi.kpi-today { border-top-color: #f59e0b; }
    .kpi .label { color: #64748b; font-size: 0.9rem; font-weight: 600; }
    .kpi .value { color: #0f172a; font-size: 2rem; font-weight: 800; line-height: 1.1; }
    .kpi .hint { color: #94a3b8; font-size: 0.85rem; }
    .chart-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 18px 20px; }
    .chart-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    .chart-head h2 { font-size: 1.05rem; font-weight: 700; color: #0f172a; margin: 0; }
    .legend { display: flex; gap: 14px; color: #475569; font-size: 0.85rem; }
    .legend span { display: inline-flex; align-items: center; gap: 6px; }
    .dot { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
    .chart { display: flex; align-items: flex-end; gap: 12px; height: 240px; padding-top: 8px; border-bottom: 1px solid #e2e8f0; }
    .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 4px; min-width: 32px; }
    .bar { width: 70%; max-width: 48px; display: flex; flex-direction: column; border-radius: 6px 6px 0 0; overflow: hidden; min-height: 0; }
    .seg { flex-basis: 0; }
    .consultations { background: #16a34a; }
    .upcoming { background: #38bdf8; }
    .cancelled { background: #f87171; }
    .bar-total { font-size: 0.8rem; font-weight: 700; color: #334155; }
    .bar-label { font-size: 0.75rem; color: #64748b; white-space: nowrap; transform: translateY(18px); height: 0; }
    .chart-card { padding-bottom: 36px; }
  `]
})
export class DentistDashboardComponent implements OnInit {
  period: ActivityPeriod = 'semaine';
  stats: ActivityStats | null = null;
  loading = false;
  errorMessage = '';

  constructor(private statsService: StatsService) {}

  ngOnInit(): void {
    this.load();
  }

  setPeriod(period: ActivityPeriod): void {
    if (period === this.period) return;
    this.period = period;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.statsService.activity(this.period).subscribe({
      next: (stats) => { this.stats = stats; this.loading = false; },
      error: () => { this.stats = null; this.errorMessage = "Impossible de charger votre activité."; this.loading = false; }
    });
  }

  /** Hauteur d'une barre en % de la plus haute. */
  height(total: number): number {
    const max = Math.max(...(this.stats?.series || []).map((b) => b.total), 1);
    return (total / max) * 100;
  }

  label(key: string): string {
    const d = new Date(`${key}T00:00:00Z`);
    return this.period === 'mois'
      ? d.toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'short', year: '2-digit' })
      : d.toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short' });
  }

  tooltip(b: ActivityBucket): string {
    const when = this.period === 'mois' ? this.label(b.key) : `semaine du ${this.label(b.key)}`;
    return `${when} : ${b.total} rendez-vous, ${b.consultations} consultations, ${b.upcoming} à venir, ${b.cancelled} annulés`;
  }

  /** Taux au format français : « 12,5 % ». */
  get rateLabel(): string {
    return `${(this.stats?.totals.cancellationRate ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
  }

  get chartLabel(): string {
    return (this.stats?.series || []).map((b) => this.tooltip(b)).join(' ; ');
  }
}
