import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PatientService } from '../../../../services/patient.service';
import { NewPatient } from '../../../../models/patient.model';

type Draft = Record<'firstName' | 'lastName' | 'birthDate' | 'phone' | 'email' | 'address' | 'allergies' | 'medicalHistory' | 'ongoingTreatments', string>;

const EMPTY: Draft = {
  firstName: '', lastName: '', birthDate: '', phone: '', email: '', address: '',
  allergies: '', medicalHistory: '', ongoingTreatments: ''
};

/** Création d'un dossier patient par le dentiste (identité, contact, rubriques médicales). */
@Component({
  selector: 'app-new-patient-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <form class="new-patient" (ngSubmit)="save()" #form="ngForm">
      <h2>Nouveau dossier patient</h2>
      <div class="grid">
        <label>Nom <em>*</em><input name="lastName" [(ngModel)]="draft.lastName" required maxlength="60" /></label>
        <label>Prénom <em>*</em><input name="firstName" [(ngModel)]="draft.firstName" required maxlength="60" /></label>
        <label>Date de naissance <em>*</em><input name="birthDate" type="date" [(ngModel)]="draft.birthDate" required [max]="today" /></label>
        <label>Téléphone<input name="phone" type="tel" [(ngModel)]="draft.phone" maxlength="20" placeholder="06 12 34 56 78" /></label>
        <label>E-mail<input name="email" type="email" [(ngModel)]="draft.email" maxlength="254" /></label>
        <label>Adresse<input name="address" [(ngModel)]="draft.address" maxlength="250" /></label>
      </div>
      <p class="hint">Un téléphone ou une adresse e-mail est obligatoire. Rubriques médicales : une entrée par ligne.</p>
      <div class="grid three">
        <label>Allergies<textarea name="allergies" rows="3" [(ngModel)]="draft.allergies"></textarea></label>
        <label>Antécédents médicaux<textarea name="medicalHistory" rows="3" [(ngModel)]="draft.medicalHistory"></textarea></label>
        <label>Traitements en cours<textarea name="ongoingTreatments" rows="3" [(ngModel)]="draft.ongoingTreatments"></textarea></label>
      </div>
      <p class="error" *ngIf="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button type="button" class="btn ghost" (click)="cancel.emit()">Annuler</button>
        <button type="submit" class="btn primary" [disabled]="saving">{{ saving ? 'Création…' : 'Créer le dossier' }}</button>
      </div>
    </form>
  `,
  styles: [`
    .new-patient { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
    h2 { margin: 0; font-size: 1.15rem; color: #0f172a; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; }
    label { display: flex; flex-direction: column; gap: 6px; font-weight: 600; color: #334155; font-size: 0.9rem; }
    label em { color: #dc2626; font-style: normal; }
    input, textarea { font: inherit; font-weight: 400; padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 10px; color: #0f172a; background: #fff; resize: vertical; }
    .hint { margin: 0; color: #64748b; font-size: 0.85rem; }
    .error { margin: 0; color: #b91c1c; font-weight: 600; }
    .actions { display: flex; justify-content: flex-end; gap: 10px; }
    .btn { padding: 10px 18px; border-radius: 10px; font: inherit; font-weight: 700; cursor: pointer; border: 1px solid transparent; }
    .btn.primary { background: #0369a1; color: #fff; }
    .btn.ghost { background: #fff; border-color: #cbd5e1; color: #334155; }
    .btn:disabled { opacity: 0.6; cursor: default; }
    @media (max-width: 800px) { .grid { grid-template-columns: 1fr; } }
  `]
})
export class NewPatientFormComponent {
  @Output() cancel = new EventEmitter<void>();

  readonly today = new Date().toISOString().slice(0, 10);
  draft: Draft = { ...EMPTY };
  saving = false;
  error = '';

  constructor(private patientService: PatientService, private router: Router) {}

  private lines(text: string): string[] {
    return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  }

  /** Vérifications locales avant l'envoi ; l'API refait les mêmes contrôles. */
  private validate(): string {
    const d = this.draft;
    if (!d.lastName.trim() || !d.firstName.trim()) return 'Le nom et le prénom sont obligatoires.';
    if (!d.birthDate) return 'La date de naissance est obligatoire.';
    if (d.birthDate > this.today) return 'La date de naissance ne peut pas être dans le futur.';
    if (!d.phone.trim() && !d.email.trim()) return 'Un téléphone ou une adresse e-mail est obligatoire.';
    for (const key of ['allergies', 'medicalHistory', 'ongoingTreatments'] as const) {
      if (this.lines(d[key]).some((l) => l.length > 300)) return '300 caractères maximum par entrée médicale.';
    }
    return '';
  }

  save(): void {
    this.error = this.validate();
    if (this.error) return;
    const d = this.draft;
    const patient: NewPatient = {
      firstName: d.firstName.trim(),
      lastName: d.lastName.trim(),
      birthDate: d.birthDate,
      allergies: this.lines(d.allergies),
      medicalHistory: this.lines(d.medicalHistory),
      ongoingTreatments: this.lines(d.ongoingTreatments)
    };
    if (d.phone.trim()) patient.phone = d.phone.trim();
    if (d.email.trim()) patient.email = d.email.trim();
    if (d.address.trim()) patient.address = d.address.trim();

    this.saving = true;
    this.patientService.create(patient).subscribe({
      next: (created) => {
        this.saving = false;
        this.router.navigate(['/admin/patients', created.id]);
      },
      error: (err) => {
        this.saving = false;
        const details = err?.error?.details;
        this.error = (Array.isArray(details) && details[0]?.message) || err?.error?.message || 'La création du dossier a échoué.';
      }
    });
  }
}
