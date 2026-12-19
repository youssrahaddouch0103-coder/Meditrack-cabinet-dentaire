import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PrescriptionVerification } from '../../models/prescription.model';
import { PrescriptionService } from '../../services/prescription.service';

@Component({
  selector: 'app-verify-prescription',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="verify-page">
      <a routerLink="/" class="back">← Retour à MediTrack</a>
      <section class="card" *ngIf="loading">
        <p>Vérification de l'ordonnance en cours…</p>
      </section>
      <section class="card valid" *ngIf="!loading && result">
        <h1>Ordonnance authentique</h1>
        <p class="subtitle">Ce document a bien été émis par MediTrack.</p>
        <dl>
          <dt>Numéro</dt><dd>{{ result.number }}</dd>
          <dt>Date d'émission</dt><dd>{{ result.issuedAt | date:'dd/MM/yyyy' }}</dd>
          <dt>Praticien</dt>
          <dd>{{ result.dentist ? (result.dentist.title || 'Dr') + ' ' + result.dentist.firstName + ' ' + result.dentist.lastName : '—' }}</dd>
          <dt>Nombre de lignes</dt><dd>{{ result.lineCount }}</dd>
        </dl>
        <p class="privacy">Par respect du secret médical, le contenu détaillé n'est pas affiché publiquement.</p>
      </section>
      <section class="card invalid" *ngIf="!loading && errorMessage" role="alert">
        <h1>Vérification impossible</h1>
        <p>{{ errorMessage }}</p>
      </section>
    </main>
  `,
  styles: [`
    .verify-page { max-width: 560px; margin: 48px auto; padding: 0 16px; display: flex; flex-direction: column; gap: 16px; }
    .back { color: #0369a1; text-decoration: none; font-weight: 600; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; }
    .card.valid { border-color: #bbf7d0; background: #f0fdf4; }
    .card.invalid { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
    h1 { margin: 0 0 8px; font-size: 1.5rem; }
    .subtitle { margin: 0 0 16px; color: #166534; }
    dl { display: grid; grid-template-columns: 160px 1fr; gap: 8px 12px; margin: 0; }
    dt { color: #475569; font-weight: 600; }
    dd { margin: 0; color: #0f172a; }
    .privacy { margin: 16px 0 0; font-size: 0.85rem; color: #475569; }
  `]
})
export class VerifyPrescriptionComponent implements OnInit {
  loading = true;
  result?: PrescriptionVerification;
  errorMessage = '';

  constructor(private route: ActivatedRoute, private service: PrescriptionService) {}

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('code') ?? '';
    this.service.verify(code).subscribe({
      next: (verification) => {
        this.result = verification;
        this.loading = false;
      },
      error: () => {
        this.errorMessage = "Cette ordonnance est introuvable ou le code de vérification est invalide.";
        this.loading = false;
      }
    });
  }
}
