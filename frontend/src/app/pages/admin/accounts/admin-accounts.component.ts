import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ManagedUser, UserAdminService } from '../../../services/user-admin.service';
import { AuthService } from '../../../services/auth.service';
import { Role } from '../../../models/auth.model';
import { ROLE_LABELS } from '../../../config/access.config';

/** Comptes et rôles : l'administrateur attribue un rôle et active ou désactive un compte (US06). */
@Component({
  selector: 'app-admin-accounts',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="accounts">
      <div class="head">
        <div>
          <h1>Comptes et rôles</h1>
          <p class="subtitle">Attribuez un rôle à chaque compte et désactivez les comptes qui ne doivent plus se connecter.</p>
        </div>
        <label>Rôle
          <select name="filter" [(ngModel)]="filter" (ngModelChange)="load()">
            <option value="">Tous</option>
            <option *ngFor="let r of roles" [value]="r">{{ label(r) }}</option>
          </select>
        </label>
      </div>

      <p class="state" *ngIf="loading">Chargement des comptes…</p>
      <p class="state error" role="alert" *ngIf="error">{{ error }}</p>
      <p class="state success" role="status" *ngIf="message">{{ message }}</p>

      <table *ngIf="!loading && users.length">
        <thead><tr><th>Nom</th><th>E-mail</th><th>Spécialité</th><th>Dernière connexion</th><th>Rôle</th><th>Statut</th></tr></thead>
        <tbody>
          <tr *ngFor="let u of users" [class.inactive]="u.active === false">
            <td class="name">{{ u.lastName | uppercase }} {{ u.firstName }} <em *ngIf="isMe(u)">(vous)</em></td>
            <td>{{ u.email }}</td>
            <td>{{ u.specialty?.name || '—' }}</td>
            <td>{{ u.lastLoginAt ? (u.lastLoginAt | date: 'dd/MM/yyyy HH:mm') : '—' }}</td>
            <td>
              <select [ngModel]="u.role" (ngModelChange)="changeRole(u, $event)" [disabled]="busy === u.id || isMe(u)" [attr.aria-label]="'Rôle de ' + u.email">
                <option *ngFor="let r of roles" [value]="r">{{ label(r) }}</option>
              </select>
            </td>
            <td>
              <button type="button" class="toggle" [class.off]="u.active === false" (click)="toggle(u)" [disabled]="busy === u.id || isMe(u)">
                {{ u.active === false ? 'Désactivé · réactiver' : 'Actif · désactiver' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="state" *ngIf="!loading && !error && users.length === 0">Aucun compte pour ce rôle.</p>
    </div>
  `,
  styles: [`
    .accounts { display: flex; flex-direction: column; gap: 14px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
    h1 { margin: 0; font-size: 2rem; color: #0f172a; }
    .subtitle { margin: 4px 0 0; color: #64748b; }
    label { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; color: #334155; }
    select { font: inherit; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; }
    .state { margin: 0; color: #64748b; }
    .state.error { color: #b91c1c; font-weight: 600; }
    .state.success { color: #15803d; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; }
    th, td { padding: 10px 14px; text-align: left; border-bottom: 1px solid #f1f5f9; color: #334155; }
    th { background: #f8fafc; color: #475569 !important; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.02em; }
    td.name { font-weight: 600; color: #0f172a; }
    td.name em { font-weight: 400; color: #64748b; }
    tr.inactive td { color: #94a3b8; }
    .toggle { padding: 6px 12px; border-radius: 999px; border: 1px solid #86efac; background: #f0fdf4; color: #15803d; font: inherit; font-weight: 600; cursor: pointer; }
    .toggle.off { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
    .toggle:disabled, select:disabled { opacity: 0.6; cursor: default; }
  `]
})
export class AdminAccountsComponent implements OnInit {
  readonly roles: Role[] = ['patient', 'dentiste', 'assistant', 'admin'];
  users: ManagedUser[] = [];
  filter: Role | '' = '';
  loading = false;
  busy = '';
  error = '';
  message = '';
  private readonly myId: string;

  constructor(private service: UserAdminService, auth: AuthService) {
    this.myId = String(auth.getUser()?.id ?? '');
  }

  ngOnInit(): void {
    this.load();
  }

  label(role: Role): string {
    return ROLE_LABELS[role];
  }

  isMe(user: ManagedUser): boolean {
    return String(user.id) === this.myId;
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.service.list(this.filter).subscribe({
      next: (users) => {
        this.users = users;
        this.loading = false;
      },
      error: () => {
        this.users = [];
        this.loading = false;
        this.error = 'Impossible de charger les comptes.';
      }
    });
  }

  private apply(user: ManagedUser, call: ReturnType<UserAdminService['setRole']>, done: string): void {
    this.busy = user.id;
    this.error = '';
    this.message = '';
    call.subscribe({
      next: (updated) => {
        Object.assign(user, { role: updated.role, active: updated.active });
        this.busy = '';
        this.message = done;
      },
      error: (err) => {
        this.busy = '';
        this.load();
        this.error = err?.error?.message || 'La modification a échoué.';
      }
    });
  }

  changeRole(user: ManagedUser, role: Role): void {
    if (role === user.role) return;
    this.apply(user, this.service.setRole(user.id, role), `${user.email} a maintenant le rôle ${this.label(role)}.`);
  }

  toggle(user: ManagedUser): void {
    const active = user.active === false;
    this.apply(user, this.service.setActive(user.id, active), `Compte ${user.email} ${active ? 'réactivé' : 'désactivé'}.`);
  }
}
