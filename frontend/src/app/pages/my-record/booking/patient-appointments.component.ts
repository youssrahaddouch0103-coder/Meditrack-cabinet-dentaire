import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AppointmentService } from '../../../services/appointment.service';
import { AvailabilityService } from '../../../services/availability.service';
import { BookableDentist, PatientAppointment } from '../../../models/appointment.model';
import { Slot, SlotDay } from '../../../models/availability.model';

/** Date du jour au cabinet (Africa/Casablanca), au format AAAA-MM-JJ. */
function cabinetToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Espace patient : ses rendez-vous à venir et la prise de rendez-vous en ligne sur un créneau libre. */
@Component({
  selector: 'app-patient-appointments',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="card appointments" id="rendez-vous">
      <h2>Mes rendez-vous</h2>
      <p class="muted" *ngIf="loadingMine">Chargement…</p>
      <p class="error" *ngIf="mineError" role="alert">{{ mineError }}</p>
      <p class="muted" *ngIf="!loadingMine && !mineError && upcoming.length === 0">Aucun rendez-vous à venir.</p>
      <ul class="upcoming" *ngIf="upcoming.length > 0">
        <li *ngFor="let a of upcoming">
          <div>
            <strong>{{ dateLabel(a.date) }} à {{ a.start }}</strong>
            <span class="muted"> · {{ dentistName(a.dentist) }}<span *ngIf="a.reason"> · {{ a.reason }}</span></span>
          </div>
          <a class="btn ghost small" [routerLink]="['/rendez-vous', a.id, 'annuler']">Annuler ou déplacer</a>
        </li>
      </ul>
    </section>

    <section class="card booking">
      <h2>Prendre rendez-vous</h2>
      <p class="muted" *ngIf="dentists.length === 0 && !loadingDentists">Aucun dentiste ne propose de créneau en ligne pour le moment.</p>

      <ng-container *ngIf="dentists.length > 0">
        <label class="field">
          <span>Dentiste</span>
          <select name="dentist" [(ngModel)]="dentistId" (ngModelChange)="selectDentist()">
            <option *ngFor="let d of dentists" [value]="d.id">{{ dentistLabel(d) }}</option>
          </select>
        </label>

        <div class="week-nav">
          <button type="button" class="btn ghost small" (click)="shiftWeek(-1)" [disabled]="from <= today || loadingSlots" aria-label="Semaine précédente">
            <span class="material-symbols-outlined">chevron_left</span>
          </button>
          <span>Du {{ dateLabel(from) }} au {{ dateLabel(to) }}</span>
          <button type="button" class="btn ghost small" (click)="shiftWeek(1)" [disabled]="loadingSlots" aria-label="Semaine suivante">
            <span class="material-symbols-outlined">chevron_right</span>
          </button>
        </div>

        <p class="muted" *ngIf="loadingSlots">Recherche des créneaux libres…</p>
        <p class="error" *ngIf="slotsError" role="alert">{{ slotsError }}</p>
        <div class="days" *ngIf="!loadingSlots && !slotsError">
          <div class="day" *ngFor="let day of days">
            <strong>{{ dayLabel(day.date) }}</strong>
            <span class="muted small-text" *ngIf="day.closed">Fermé<span *ngIf="day.reason"> ({{ day.reason }})</span></span>
            <span class="muted small-text" *ngIf="!day.closed && day.slots.length === 0">Complet</span>
            <div class="slots">
              <button type="button" *ngFor="let s of day.slots" class="slot" [class.selected]="isSelected(day.date, s)"
                      (click)="pick(day.date, s)">{{ s.start }}</button>
            </div>
          </div>
        </div>

        <form class="confirm" *ngIf="selected" (ngSubmit)="book()">
          <p>Rendez-vous le <strong>{{ dateLabel(selected.date) }} à {{ selected.start }}</strong> avec {{ selectedDentistName }}.</p>
          <label class="field">
            <span>Motif (facultatif)</span>
            <input type="text" name="reason" [(ngModel)]="reason" maxlength="200" placeholder="Ex. : douleur, contrôle, détartrage" />
          </label>
          <button type="submit" class="btn primary" [disabled]="booking">{{ booking ? 'Réservation…' : 'Confirmer le rendez-vous' }}</button>
        </form>
      </ng-container>

      <p class="error" *ngIf="bookError" role="alert">{{ bookError }}</p>
      <p class="success" *ngIf="successMessage" role="status">{{ successMessage }}</p>
    </section>
  `,
  styles: [`
    :host { display: contents; }
    .card { background: var(--bg-surface, #fff); border: 1px solid var(--border-color, #e2e8f0); border-radius: 16px; padding: 18px 20px; }
    h2 { margin: 0 0 10px; font-size: 1.05rem; }
    .muted { color: var(--text-secondary, #64748b); margin: 0; }
    .small-text { font-size: 0.8rem; }
    .error { color: #dc2626; margin: 8px 0 0; font-weight: 600; }
    .success { color: #059669; margin: 8px 0 0; font-weight: 600; }
    .upcoming { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
    .upcoming li { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 12px; border: 1px solid var(--border-color, #e2e8f0); border-radius: 12px; }
    .btn { display: inline-flex; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 10px; font: inherit; font-weight: 600; cursor: pointer; border: 1px solid transparent; text-decoration: none; }
    .btn.small { padding: 6px 10px; font-size: 0.85rem; }
    .btn.primary { background: linear-gradient(135deg, #38bdf8, #0284c7); color: #fff; }
    .btn.ghost { background: transparent; border-color: var(--border-color, #cbd5e1); color: inherit; }
    .btn:disabled { opacity: 0.5; cursor: default; }
    .field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; font-weight: 600; }
    select, input { font: inherit; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--border-color, #cbd5e1); background: var(--bg-surface, #fff); color: inherit; }
    .week-nav { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; font-weight: 600; }
    .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; }
    @media (max-width: 760px) { .days { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .day { display: flex; flex-direction: column; gap: 6px; padding: 10px; border: 1px solid var(--border-color, #e2e8f0); border-radius: 12px; }
    .day strong::first-letter { text-transform: uppercase; }
    .slots { display: flex; flex-wrap: wrap; gap: 6px; }
    .slot { padding: 5px 8px; border-radius: 8px; border: 1px solid #38bdf8; background: transparent; color: #0ea5e9; font: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer; }
    .slot.selected, .slot:hover { background: #0284c7; color: #fff; border-color: #0284c7; }
    .confirm { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border-color, #e2e8f0); }
    .confirm p { margin: 0 0 10px; }
  `]
})
export class PatientAppointmentsComponent implements OnInit {
  today = cabinetToday();
  from = this.today;
  to = addDays(this.today, 6);

  appointments: PatientAppointment[] = [];
  dentists: BookableDentist[] = [];
  dentistId = '';
  days: SlotDay[] = [];
  selected: { date: string; start: string } | null = null;
  reason = '';

  loadingMine = true;
  loadingDentists = true;
  loadingSlots = false;
  booking = false;
  mineError = '';
  slotsError = '';
  bookError = '';
  successMessage = '';

  constructor(private appointmentService: AppointmentService, private availability: AvailabilityService) {}

  ngOnInit(): void {
    this.loadMine();
    this.appointmentService.dentists().subscribe({
      next: (list) => {
        this.dentists = list;
        this.loadingDentists = false;
        if (list.length > 0) {
          this.dentistId = String(list[0].id);
          this.loadSlots();
        }
      },
      error: () => {
        this.loadingDentists = false;
        this.bookError = 'Impossible de charger la liste des dentistes.';
      }
    });
  }

  /** Rendez-vous confirmés à venir (à partir d'aujourd'hui). */
  get upcoming(): PatientAppointment[] {
    return this.appointments.filter((a) => a.status === 'confirme' && a.date >= this.today);
  }

  get selectedDentistName(): string {
    const d = this.dentists.find((x) => String(x.id) === this.dentistId);
    return d ? this.dentistLabel(d) : '';
  }

  loadMine(): void {
    this.loadingMine = true;
    this.appointmentService.mine().subscribe({
      next: (list) => { this.appointments = list; this.loadingMine = false; },
      error: () => { this.mineError = 'Impossible de charger vos rendez-vous.'; this.loadingMine = false; }
    });
  }

  selectDentist(): void {
    this.from = this.today;
    this.to = addDays(this.today, 6);
    this.loadSlots();
  }

  shiftWeek(direction: number): void {
    const from = addDays(this.from, 7 * direction);
    this.from = from < this.today ? this.today : from;
    this.to = addDays(this.from, 6);
    this.loadSlots();
  }

  loadSlots(): void {
    if (!this.dentistId) return;
    this.loadingSlots = true;
    this.slotsError = '';
    this.selected = null;
    this.availability.slots(this.dentistId, this.from, this.to).subscribe({
      next: (res) => { this.days = res.days; this.loadingSlots = false; },
      error: () => { this.days = []; this.slotsError = 'Impossible de charger les créneaux.'; this.loadingSlots = false; }
    });
  }

  pick(date: string, slot: Slot): void {
    this.selected = { date, start: slot.start };
    this.bookError = '';
    this.successMessage = '';
  }

  isSelected(date: string, slot: Slot): boolean {
    return !!this.selected && this.selected.date === date && this.selected.start === slot.start;
  }

  book(): void {
    if (!this.selected || this.booking) return;
    const { date, start } = this.selected;
    this.booking = true;
    this.bookError = '';
    this.appointmentService.book(this.dentistId, date, start, this.reason).subscribe({
      next: (a) => {
        this.booking = false;
        this.reason = '';
        this.successMessage = `Rendez-vous confirmé le ${this.dateLabel(a.date)} à ${a.start}. Un e-mail de confirmation vous est envoyé.`;
        this.loadMine();
        this.loadSlots();
      },
      error: (err) => {
        this.booking = false;
        this.bookError = err?.error?.message || 'La réservation a échoué. Réessayez.';
        if (err?.status === 409) this.loadSlots();
      }
    });
  }

  dentistLabel(d: BookableDentist): string {
    const name = `Dr ${d.firstName} ${d.lastName || ''}`.trim();
    return d.specialty ? `${name} · ${d.specialty}` : name;
  }

  dentistName(d: PatientAppointment['dentist']): string {
    return d ? `Dr ${d.firstName} ${d.lastName || ''}`.trim() : 'Dentiste';
  }

  dateLabel(date: string): string {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
  }

  dayLabel(date: string): string {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
  }
}
