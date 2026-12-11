import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AvailabilityService } from '../../../services/availability.service';
import {
  AvailabilityRange, ClosedDay, SLOT_DURATIONS, SlotDay, WEEK_DAYS
} from '../../../models/availability.model';

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Le dentiste définit sa semaine type, la durée de ses créneaux et ses jours de fermeture. */
@Component({
  selector: 'app-admin-availability',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="availability-page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Mes disponibilités</h1>
          <p class="page-subtitle">Les patients ne pourront réserver que les créneaux libres de ces plages.</p>
        </div>
        <button type="button" class="btn primary" (click)="save()" [disabled]="saving || loading || errors.length > 0">
          {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </div>

      <p class="state" *ngIf="loading">Chargement…</p>
      <div class="banner error" *ngIf="loadError">{{ loadError }}</div>

      <ng-container *ngIf="!loading && !loadError">
        <div class="banner success" *ngIf="savedMessage">{{ savedMessage }}</div>
        <div class="banner error" *ngIf="errors.length > 0 || saveErrors.length > 0">
          <span *ngFor="let e of errors.concat(saveErrors)">{{ e }}</span>
        </div>

        <section class="card">
          <h2>Durée d'un créneau</h2>
          <select [(ngModel)]="slotDuration" (ngModelChange)="changed()" aria-label="Durée d'un créneau">
            <option *ngFor="let d of durations" [ngValue]="d">{{ d }} minutes</option>
          </select>
        </section>

        <section class="card">
          <h2>Semaine type</h2>
          <div class="day-row" *ngFor="let d of weekDays">
            <span class="day-label">{{ d.label }}</span>
            <div class="ranges">
              <span class="closed" *ngIf="rangesOf(d.day).length === 0">Fermé</span>
              <div class="range" *ngFor="let r of rangesOf(d.day)">
                <input type="time" [(ngModel)]="r.start" (ngModelChange)="changed()" [attr.aria-label]="d.label + ' début'" />
                <span>à</span>
                <input type="time" [(ngModel)]="r.end" (ngModelChange)="changed()" [attr.aria-label]="d.label + ' fin'" />
                <button type="button" class="icon-btn" (click)="removeRange(r)" [attr.aria-label]="'Retirer la plage du ' + d.label">
                  <span class="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>
            <button type="button" class="btn ghost" (click)="addRange(d.day)">+ Plage</button>
          </div>
        </section>

        <section class="card">
          <h2>Jours fermés</h2>
          <p class="muted" *ngIf="closedDays.length === 0">Aucun jour de fermeture prévu.</p>
          <ul class="closed-list" *ngIf="closedDays.length > 0">
            <li *ngFor="let c of closedDays">
              <span class="date">{{ formatDate(c.date, true) }}</span>
              <span class="muted">{{ c.reason }}</span>
              <button type="button" class="icon-btn" (click)="removeClosedDay(c)" [attr.aria-label]="'Retirer le ' + c.date">
                <span class="material-symbols-outlined">close</span>
              </button>
            </li>
          </ul>
          <form class="closed-form" (ngSubmit)="addClosedDay()">
            <input type="date" name="newDate" [(ngModel)]="newClosedDate" aria-label="Date de fermeture" required />
            <input type="text" name="newReason" [(ngModel)]="newClosedReason" maxlength="120" placeholder="Motif (facultatif)" aria-label="Motif" />
            <button type="submit" class="btn ghost" [disabled]="!newClosedDate">Ajouter</button>
          </form>
        </section>

        <section class="card">
          <h2>Aperçu des 7 prochains jours</h2>
          <p class="muted" *ngIf="!preview">L'aperçu s'affiche après l'enregistrement.</p>
          <div class="preview" *ngIf="preview">
            <div class="preview-day" *ngFor="let day of preview">
              <strong>{{ formatDate(day.date, false) }}</strong>
              <span class="muted" *ngIf="day.closed">Fermé{{ day.reason ? ' : ' + day.reason : '' }}</span>
              <span class="muted" *ngIf="!day.closed && day.slots.length === 0">Aucun créneau</span>
              <span class="slot-count" *ngIf="day.slots.length > 0">
                {{ day.slots.length }} créneau{{ day.slots.length > 1 ? 'x' : '' }} · {{ day.slots[0].start }} → {{ day.slots[day.slots.length - 1].end }}
              </span>
            </div>
          </div>
        </section>
      </ng-container>
    </div>
  `,
  styles: [`
    .availability-page { display: flex; flex-direction: column; gap: 20px; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
    .page-title { font-size: 1.8rem; font-weight: 800; color: #0f172a; margin: 0 0 6px; }
    .page-subtitle { font-size: 0.95rem; color: #64748b; margin: 0; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
    .card h2 { font-size: 1.05rem; font-weight: 700; color: #0f172a; margin: 0; }
    .state { color: #64748b; }
    .banner { display: flex; flex-direction: column; gap: 4px; padding: 12px 16px; border-radius: 12px; }
    .banner.error { background: #fef2f2; color: #b91c1c; }
    .banner.success { background: #ecfdf5; color: #047857; }
    select, input { font: inherit; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; color: #0f172a; }
    select { max-width: 200px; }
    .day-row { display: grid; grid-template-columns: 110px 1fr auto; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #f1f5f9; }
    .day-label { font-weight: 600; color: #0f172a; }
    .ranges { display: flex; flex-wrap: wrap; gap: 10px; }
    .range { display: flex; align-items: center; gap: 6px; color: #64748b; }
    .closed { color: #94a3b8; font-style: italic; }
    .btn { padding: 8px 16px; border-radius: 10px; font-weight: 600; cursor: pointer; border: 1px solid transparent; }
    .btn.primary { background: #0369a1; color: #fff; }
    .btn.primary:disabled { opacity: 0.5; cursor: default; }
    .btn.ghost { background: #e0f2fe; color: #0369a1; }
    .btn.ghost:disabled { opacity: 0.5; cursor: default; }
    .icon-btn { border: none; background: transparent; color: #94a3b8; cursor: pointer; display: inline-flex; padding: 4px; }
    .icon-btn:hover { color: #b91c1c; }
    .muted { color: #64748b; }
    .closed-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .closed-list li { display: flex; gap: 12px; align-items: center; }
    .closed-list .date { color: #0f172a; font-weight: 600; }
    .closed-list .date::first-letter, .preview-day strong::first-letter { text-transform: uppercase; }
    .closed-form { display: flex; gap: 10px; flex-wrap: wrap; }
    .preview { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
    .preview-day { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border-radius: 12px; background: #f8fafc; }
    .preview-day strong { color: #0f172a; }
    .slot-count { color: #0369a1; font-weight: 600; }
    @media (max-width: 640px) { .day-row { grid-template-columns: 1fr; } }
  `]
})
export class AdminAvailabilityComponent implements OnInit {
  readonly durations = SLOT_DURATIONS;
  readonly weekDays = WEEK_DAYS;

  slotDuration = 30;
  weekly: AvailabilityRange[] = [];
  closedDays: ClosedDay[] = [];
  preview: SlotDay[] | null = null;

  newClosedDate = '';
  newClosedReason = '';

  loading = true;
  saving = false;
  loadError = '';
  savedMessage = '';
  saveErrors: string[] = [];
  errors: string[] = [];

  private dentistId = '';

  constructor(private availabilityService: AvailabilityService) {}

  ngOnInit(): void {
    this.availabilityService.getMine().subscribe({
      next: (a) => {
        this.dentistId = a.dentist;
        this.slotDuration = a.slotDuration;
        this.weekly = a.weekly.map((r) => ({ ...r }));
        this.closedDays = a.closedDays.map((c) => ({ ...c }));
        this.loading = false;
        this.validate();
        if (this.weekly.length > 0) this.loadPreview();
      },
      error: () => {
        this.loadError = 'Impossible de charger vos disponibilités.';
        this.loading = false;
      }
    });
  }

  /** Date « AAAA-MM-JJ » en toutes lettres, sans décalage de fuseau. */
  formatDate(date: string, long: boolean): string {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString('fr-FR', long
      ? { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
  }

  rangesOf(day: number): AvailabilityRange[] {
    return this.weekly.filter((r) => r.day === day);
  }

  addRange(day: number): void {
    const existing = this.rangesOf(day);
    const last = existing[existing.length - 1];
    this.weekly.push(last ? { day, start: last.end < '14:00' ? '14:00' : last.end, end: '18:00' } : { day, start: '09:00', end: '12:00' });
    this.changed();
  }

  removeRange(range: AvailabilityRange): void {
    this.weekly = this.weekly.filter((r) => r !== range);
    this.changed();
  }

  addClosedDay(): void {
    if (!this.newClosedDate) return;
    if (!this.closedDays.some((c) => c.date === this.newClosedDate)) {
      this.closedDays = [...this.closedDays, { date: this.newClosedDate, reason: this.newClosedReason.trim() || undefined }]
        .sort((a, b) => a.date.localeCompare(b.date));
    }
    this.newClosedDate = '';
    this.newClosedReason = '';
    this.changed();
  }

  removeClosedDay(day: ClosedDay): void {
    this.closedDays = this.closedDays.filter((c) => c !== day);
    this.changed();
  }

  changed(): void {
    this.savedMessage = '';
    this.saveErrors = [];
    this.validate();
  }

  /** Mêmes règles que l'API : plage dans le bon sens, au moins un créneau, pas de chevauchement. */
  validate(): void {
    const errors: string[] = [];
    for (const { day, label } of WEEK_DAYS) {
      const ranges = this.rangesOf(day).filter((r) => r.start && r.end);
      if (this.rangesOf(day).length !== ranges.length) errors.push(`${label} : renseignez le début et la fin de chaque plage.`);
      for (const r of ranges) {
        if (toMinutes(r.end) - toMinutes(r.start) < this.slotDuration) {
          errors.push(`${label} : la plage ${r.start}–${r.end} doit finir après son début et contenir au moins un créneau.`);
        }
      }
      const sorted = [...ranges].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
      for (let i = 1; i < sorted.length; i += 1) {
        if (toMinutes(sorted[i].start) < toMinutes(sorted[i - 1].end)) {
          errors.push(`${label} : les plages ${sorted[i - 1].start}–${sorted[i - 1].end} et ${sorted[i].start}–${sorted[i].end} se chevauchent.`);
        }
      }
    }
    this.errors = errors;
  }

  save(): void {
    this.validate();
    if (this.errors.length > 0) return;
    this.saving = true;
    this.saveErrors = [];
    this.availabilityService.saveMine({ slotDuration: this.slotDuration, weekly: this.weekly, closedDays: this.closedDays }).subscribe({
      next: (a) => {
        this.dentistId = a.dentist;
        this.weekly = a.weekly.map((r) => ({ ...r }));
        this.closedDays = a.closedDays.map((c) => ({ ...c }));
        this.saving = false;
        this.savedMessage = 'Disponibilités enregistrées.';
        this.loadPreview();
      },
      error: (err) => {
        const details: { message: string }[] = err?.error?.details || [];
        this.saveErrors = details.length > 0 ? details.map((d) => d.message) : ["L'enregistrement a échoué. Réessayez."];
        this.saving = false;
      }
    });
  }

  private loadPreview(): void {
    if (!this.dentistId) return;
    this.availabilityService.slots(this.dentistId).subscribe({
      next: (res) => (this.preview = res.days),
      error: () => (this.preview = null)
    });
  }
}
