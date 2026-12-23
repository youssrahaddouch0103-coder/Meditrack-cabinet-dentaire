import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { CabinetSettingsService } from '../../services/cabinet-settings.service';
import { CabinetSettings } from '../../models/cabinet-settings.model';
import { AuthService } from '../../services/auth.service';

/**
 * Section « Prendre rendez-vous » de l'accueil : infos pratiques du cabinet et accès à la
 * réservation en ligne, qui se fait dans l'espace patient sur les créneaux libres des dentistes.
 */
@Component({
  selector: 'app-appointment',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './appointment.component.html',
  styleUrl: './appointment.component.scss'
})
export class AppointmentComponent implements OnInit, OnDestroy {
  settings: CabinetSettings = {};

  private settingsSubscription?: Subscription;

  constructor(private settingsService: CabinetSettingsService, private auth: AuthService) {}

  /** Patient déjà connecté : le bouton mène directement à son espace. */
  get isPatient(): boolean {
    return this.auth.isLoggedIn() && this.auth.hasRole('patient');
  }

  ngOnInit(): void {
    this.settingsSubscription = this.settingsService.settings$.subscribe(settings => {
      if (settings) {
        this.settings = settings;
      }
    });
  }

  ngOnDestroy(): void {
    this.settingsSubscription?.unsubscribe();
  }

  formatPhoneRaw(phone?: string): string {
    return this.settingsService.formatPhoneRaw(phone);
  }

  formatWhatsAppLink(phone?: string): string {
    return this.settingsService.formatWhatsAppLink(phone);
  }

  formatLocationDisplay(): string {
    return this.settingsService.formatLocationDisplay(this.settings);
  }

  formatWeekdayHours(): string {
    return `${this.settings.mondayMorning || '09:30 - 13:00'} | ${this.settings.mondayAfternoon || '15:30 - 19:00'}`;
  }

  formatSaturdayHours(): string {
    return this.settings.saturdayMorning || '09:30 - 13:00';
  }
}
