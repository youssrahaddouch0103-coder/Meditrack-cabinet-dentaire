import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../services/auth.service';
import { DentistDashboardComponent } from './dentist/dentist-dashboard.component';
import { AssistantDashboardComponent } from './assistant/assistant-dashboard.component';
import { AdminReportsComponent } from './admin/admin-reports.component';

/** Tableau de bord selon le rôle : activité du dentiste, stock de l'assistante, rapports de l'administrateur. */
@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, DentistDashboardComponent, AssistantDashboardComponent, AdminReportsComponent],
  template: `
    <app-dentist-dashboard *ngIf="view === 'dentiste'"></app-dentist-dashboard>
    <app-assistant-dashboard *ngIf="view === 'assistant'"></app-assistant-dashboard>
    <app-admin-reports *ngIf="view === 'admin'"></app-admin-reports>
  `
})
export class AdminDashboardComponent {
  readonly view: 'dentiste' | 'assistant' | 'admin' | null;

  constructor(auth: AuthService) {
    this.view = auth.hasRole('dentiste') ? 'dentiste'
      : auth.hasRole('assistant') ? 'assistant'
      : auth.hasRole('admin') ? 'admin' : null;
  }
}
