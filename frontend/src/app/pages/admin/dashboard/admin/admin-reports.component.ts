import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReportService, SpecialtyReport } from '../../../../services/report.service';

type Preset = 'month' | 'quarter' | 'all';

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Tableau de bord de l'administrateur : activité du cabinet par spécialité, export CSV. */
@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="reports">
      <div class="head">
        <div>
          <h1>Activité du cabinet</h1>
          <p class="subtitle">Rendez-vous par spécialité : consultations honorées, à venir et annulations.</p>
        </div>
        <button type="button" class="btn" (click)="exportCsv()" [disabled]="!report || exporting">
          <span class="material-symbols-outlined">download</span> {{ exporting ? 'Export…' : 'Exporter en CSV' }}
        </button>
      </div>

      <div class="period">
        <div class="presets" role="group" aria-label="Période">
          <button type="button" [class.active]="preset === 'month'" (click)="usePreset('month')">Ce mois</button>
          <button type="button" [class.active]="preset === 'quarter'" (click)="usePreset('quarter')">3 derniers mois</button>
          <button type="button" [class.active]="preset === 'all'" (click)="usePreset('all')">Depuis le début</button>
        </div>
        <label>Du <input type="date" name="from" [(ngModel)]="from" (change)="custom()" /></label>
        <label>au <input type="date" name="to" [(ngModel)]="to" (change)="custom()" /></label>
      </div>

      <p class="state" *ngIf="loading">Chargement du rapport…</p>
      <p class="state error" role="alert" *ngIf="error">{{ error }}</p>

      <ng-container *ngIf="report && !loading && !error">
        <div class="kpis">
          <div class="kpi"><span>Rendez-vous</span><strong>{{ report.totals.total }}</strong></div>
          <div class="kpi green"><span>Consultations</span><strong>{{ report.totals.consultations }}</strong></div>
          <div class="kpi blue"><span>À venir</span><strong>{{ report.totals.upcoming }}</strong></div>
          <div class="kpi red"><span>Taux d'annulation</span><strong>{{ report.totals.cancellationRate | number: '1.0-1' }} %</strong></div>
        </div>

        <table>
          <thead>
            <tr><th>Spécialité</th><th>Dentistes actifs</th><th>Rendez-vous</th><th>Consultations</th><th>À venir</th><th>Annulés</th><th>Taux d'annulation</th></tr>
          </thead>
          <tbody>
            <tr *ngFor="let r of report.rows">
              <td class="name">{{ r.name }}</td><td>{{ r.dentists }}</td><td>{{ r.total }}</td><td>{{ r.consultations }}</td>
              <td>{{ r.upcoming }}</td><td>{{ r.cancelled }}</td><td>{{ r.cancellationRate | number: '1.0-1' }} %</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td><td>{{ report.totals.dentists }}</td><td>{{ report.totals.total }}</td><td>{{ report.totals.consultations }}</td>
              <td>{{ report.totals.upcoming }}</td><td>{{ report.totals.cancelled }}</td><td>{{ report.totals.cancellationRate | number: '1.0-1' }} %</td>
            </tr>
          </tfoot>
        </table>
      </ng-container>
    </div>
  `,
  styles: [`
    .reports { display: flex; flex-direction: column; gap: 16px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
    h1 { margin: 0; font-size: 2rem; color: #0f172a; }
    .subtitle { margin: 4px 0 0; color: #64748b; }
    .btn { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border: none; border-radius: 10px; background: #0369a1; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .btn:disabled { opacity: 0.6; cursor: default; }
    .period { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 12px 16px; }
    .presets { display: inline-flex; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; }
    .presets button { padding: 8px 14px; border: none; background: #fff; color: #334155; font: inherit; font-weight: 600; cursor: pointer; }
    .presets button.active { background: #0369a1; color: #fff; }
    label { display: inline-flex; align-items: center; gap: 6px; color: #334155; font-weight: 600; }
    input { font: inherit; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
    .state { margin: 0; color: #64748b; }
    .state.error { color: #b91c1c; font-weight: 600; }
    .kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
    .kpi { background: #fff; border: 1px solid #e2e8f0; border-top: 4px solid #0369a1; border-radius: 14px; padding: 14px 18px; display: flex; flex-direction: column; gap: 4px; }
    .kpi span { color: #64748b; font-weight: 600; }
    .kpi strong { font-size: 1.8rem; color: #0f172a; }
    .kpi.green { border-top-color: #16a34a; } .kpi.blue { border-top-color: #38bdf8; } .kpi.red { border-top-color: #ef4444; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; }
    th, td { padding: 10px 14px; text-align: right; border-bottom: 1px solid #f1f5f9; color: #334155; }
    th:first-child, td:first-child { text-align: left; }
    th { background: #f8fafc; color: #475569 !important; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.02em; }
    td.name { font-weight: 600; color: #0f172a; }
    tfoot td { font-weight: 700; background: #f0f9ff; color: #0f172a; }
    @media (max-width: 900px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `]
})
export class AdminReportsComponent implements OnInit {
  preset: Preset | null = 'month';
  from = '';
  to = '';
  report: SpecialtyReport | null = null;
  loading = false;
  exporting = false;
  error = '';

  constructor(private reports: ReportService) {}

  ngOnInit(): void {
    this.usePreset('month');
  }

  usePreset(preset: Preset, today = new Date()): void {
    this.preset = preset;
    if (preset === 'all') {
      this.from = '';
      this.to = '';
    } else {
      const start = preset === 'month'
        ? new Date(today.getFullYear(), today.getMonth(), 1)
        : new Date(today.getFullYear(), today.getMonth() - 2, 1);
      this.from = iso(start);
      this.to = iso(new Date(today.getFullYear(), today.getMonth() + 1, 0));
    }
    this.load();
  }

  custom(): void {
    this.preset = null;
    if (this.from && this.to && this.from > this.to) {
      this.error = 'La date de fin doit suivre la date de début.';
      this.report = null;
      return;
    }
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.reports.specialties(this.from, this.to).subscribe({
      next: (report) => {
        this.report = report;
        this.loading = false;
      },
      error: (err) => {
        this.report = null;
        this.loading = false;
        this.error = err?.error?.details?.[0]?.message || 'Impossible de charger le rapport d’activité.';
      }
    });
  }

  exportCsv(): void {
    this.exporting = true;
    this.reports.specialtiesCsv(this.from, this.to).subscribe({
      next: (blob) => {
        this.exporting = false;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `rapport-specialites${this.from ? '-' + this.from : ''}${this.to ? '-' + this.to : ''}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
      },
      error: () => {
        this.exporting = false;
        this.error = 'L’export CSV a échoué.';
      }
    });
  }
}
