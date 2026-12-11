import { EntityId } from './common.model';

/** Plage d'ouverture hebdomadaire : jour (0 = dimanche … 6 = samedi), heures « HH:MM ». */
export interface AvailabilityRange {
  day: number;
  start: string;
  end: string;
}

export interface ClosedDay {
  date: string;
  reason?: string;
}

export interface Availability {
  id?: EntityId;
  dentist: EntityId;
  slotDuration: number;
  weekly: AvailabilityRange[];
  closedDays: ClosedDay[];
}

export type AvailabilityUpdate = Pick<Availability, 'slotDuration' | 'weekly' | 'closedDays'>;

export interface Slot {
  start: string;
  end: string;
}

export interface SlotDay {
  date: string;
  closed: boolean;
  reason?: string;
  slots: Slot[];
}

export interface SlotsResponse {
  slotDuration: number;
  from: string;
  to: string;
  days: SlotDay[];
}

export const SLOT_DURATIONS = [15, 20, 30, 45, 60];

/** Jours dans l'ordre d'affichage (lundi en premier). */
export const WEEK_DAYS: { day: number; label: string }[] = [
  { day: 1, label: 'Lundi' },
  { day: 2, label: 'Mardi' },
  { day: 3, label: 'Mercredi' },
  { day: 4, label: 'Jeudi' },
  { day: 5, label: 'Vendredi' },
  { day: 6, label: 'Samedi' },
  { day: 0, label: 'Dimanche' }
];
