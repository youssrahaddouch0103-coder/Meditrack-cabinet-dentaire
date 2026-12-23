import { EntityId } from './common.model';

/** Dentiste proposé au patient pour réserver. */
export interface BookableDentist {
  id: EntityId;
  firstName: string;
  lastName?: string;
  title?: string;
  specialty?: string | null;
}

/** Rendez-vous vu par le patient. */
export interface PatientAppointment {
  id: EntityId;
  date: string;
  start: string;
  end: string;
  status: 'confirme' | 'annule';
  reason?: string;
  dentist: { firstName: string; lastName?: string; title?: string } | null;
}
