import { Role } from '../models/auth.model';

/** Rôles qui ont accès à l'espace de gestion (/admin). */
export const STAFF_ROLES: Role[] = ['admin', 'dentiste', 'assistant'];

/** Rôles autorisés pour chaque page de l'espace de gestion. */
export const ADMIN_PAGE_ROLES: Record<string, Role[]> = {
  'tableau-de-bord': STAFF_ROLES,
  patients: ['dentiste', 'assistant'],
  agenda: ['dentiste'],
  disponibilites: ['dentiste'],
  stock: ['assistant'],
  equipe: ['admin']
};

export const ROLE_LABELS: Record<Role, string> = {
  patient: 'Patient',
  dentiste: 'Dentiste',
  assistant: 'Assistant(e)',
  admin: 'Administrateur'
};
