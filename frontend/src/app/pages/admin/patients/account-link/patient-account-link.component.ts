import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PatientService } from '../../../../services/patient.service';
import { LinkedAccount } from '../../../../models/patient.model';

/** Rattache le compte en ligne d'un patient à son dossier, pour qu'il le consulte depuis « Mon dossier ». */
@Component({
  selector: 'app-patient-account-link',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="account-box">
      <h3><span class="material-symbols-outlined">person</span> Accès en ligne du patient</h3>

      <p class="muted" *ngIf="loading">Chargement…</p>

      <ng-container *ngIf="!loading">
        <div class="linked" *ngIf="account; else linkForm">
          <span>Rattaché au compte <strong>{{ account.email }}</strong> : le patient consulte son dossier dans « Mon dossier ».</span>
          <button type="button" class="btn ghost" (click)="unlink()" [disabled]="busy">Détacher</button>
        </div>
        <ng-template #linkForm>
          <p class="muted">Le patient crée son compte sur le site (Inscription), puis vous saisissez ici l'e-mail de ce compte.</p>
          <form class="link-form" (ngSubmit)="link()">
            <input type="email" name="email" [(ngModel)]="email" placeholder="E-mail du compte patient" required aria-label="E-mail du compte patient" />
            <button type="submit" class="btn primary" [disabled]="busy || !email.trim()">Rattacher</button>
          </form>
        </ng-template>
        <p class="error" *ngIf="error" role="alert">{{ error }}</p>
      </ng-container>
    </div>
  `,
  styles: [`
    .account-box { margin-top: 20px; padding: 16px; border: 1px dashed #cbd5e1; border-radius: 12px; }
    h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; font-size: 1rem; color: #0f172a; }
    .muted { color: #64748b; margin: 0 0 10px; font-size: 0.9rem; }
    .linked { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; color: #334155; }
    .link-form { display: flex; gap: 8px; flex-wrap: wrap; }
    .link-form input { flex: 1; min-width: 220px; padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; }
    .btn { padding: 9px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; border: 1px solid transparent; }
    .btn.primary { background: #0369a1; color: #fff; }
    .btn.ghost { background: #fff; border-color: #cbd5e1; color: #334155; }
    .btn:disabled { opacity: 0.5; cursor: default; }
    .error { color: #b91c1c; margin: 8px 0 0; font-weight: 600; }
  `]
})
export class PatientAccountLinkComponent implements OnInit {
  @Input({ required: true }) patientId!: string;

  account: LinkedAccount | null = null;
  email = '';
  loading = true;
  busy = false;
  error = '';

  constructor(private patientService: PatientService) {}

  ngOnInit(): void {
    this.patientService.getAccount(this.patientId).subscribe({
      next: (account) => { this.account = account; this.loading = false; },
      error: () => { this.error = "Impossible de vérifier l'accès en ligne."; this.loading = false; }
    });
  }

  link(): void {
    this.busy = true;
    this.error = '';
    this.patientService.linkAccount(this.patientId, this.email.trim()).subscribe({
      next: (account) => { this.account = account; this.email = ''; this.busy = false; },
      error: (err) => { this.error = err?.error?.message || 'Rattachement impossible.'; this.busy = false; }
    });
  }

  unlink(): void {
    this.busy = true;
    this.error = '';
    this.patientService.unlinkAccount(this.patientId).subscribe({
      next: () => { this.account = null; this.busy = false; },
      error: () => { this.error = 'Détachement impossible.'; this.busy = false; }
    });
  }
}
