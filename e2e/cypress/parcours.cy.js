const dentist = 'dentiste-e2e@example.com';
const patient = 'patient-e2e@example.com';
const password = 'MediTrack-Fictif-E2E-31!';

function openLogin() {
  cy.clock(Date.now(), ['setTimeout', 'clearTimeout']);
  cy.visit('/admin/login');
  cy.get('#email').should('be.visible');
  // Le formulaire vide les champs 150 ms après son affichage pour désactiver l’autoremplissage.
  cy.tick(150);
  cy.clock().then((clock) => clock.restore());
}

function submitLogin(email, value) {
  cy.get('#email').clear().type(email);
  cy.get('#motDePasse').clear().type(value, { log: false });
  cy.contains('button', 'Se connecter').click();
}

function login(email) {
  cy.intercept('POST', '/api/auth/login').as('login');
  openLogin();
  submitLogin(email, password);
  return cy.wait('@login').then(({ response }) => {
    expect(response.statusCode).to.equal(200);
    return cy.location('pathname').should('not.eq', '/admin/login').then(() => ({
      user: response.body.user, headers: { Authorization: `Bearer ${response.body.token}` }
    }));
  });
}

const clinicDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit'
});

function cabinetDate(offset) {
  const date = new Date(`${clinicDay.format(new Date())}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

describe('Parcours MediTrack sur Docker', () => {
  it('refuse un mauvais mot de passe puis ouvre le tableau de bord du dentiste', () => {
    cy.intercept('POST', '/api/auth/login').as('login');
    openLogin();
    submitLogin(dentist, 'Mauvais-mot-de-passe!');
    cy.wait('@login').its('response.statusCode').should('eq', 401);
    cy.get('[role="alert"]').should('be.visible');
    submitLogin(dentist, password);
    cy.wait('@login').its('response.statusCode').should('eq', 200);
    cy.contains('h1', 'Mon activité').should('be.visible');
  });

  it('crée un dossier via l’API du dentiste et le retrouve dans le cabinet', () => {
    login(dentist).then(({ headers }) => {
      const firstName = `Sara-${Date.now()}`;
      const body = { firstName, lastName: 'E2E', birthDate: '1990-05-01', phone: '0600000041' };
      return cy.request({ method: 'POST', url: '/api/patients', headers, body });
    }).then(({ status, body: { patient: created } }) => {
      expect(status).to.equal(201);
      expect(created.fileNumber).to.match(/^P-\d+$/);
      cy.visit('/admin/patients');
      cy.get('input[aria-label="Rechercher un patient"]').type(created.fileNumber);
      cy.contains('tr', created.fileNumber).contains('a', 'Ouvrir').click();
      cy.location('pathname').should('eq', `/admin/patients/${created.id}`);
      cy.contains('h1', created.firstName).should('be.visible');
      cy.contains('p', created.fileNumber).should('be.visible');
    });
  });

  it('réserve un créneau patient, le retrouve dans l’agenda du dentiste puis l’annule', () => {
    const date = cabinetDate(2);
    const start = '10:30';
    const weekly = Array.from({ length: 7 }, (_, day) => ({ day, start: '10:00', end: '12:00' }));
    let dentistId;

    login(dentist).then(({ user, headers }) => {
      dentistId = user.id;
      return cy.request({ method: 'PUT', url: '/api/availability/me', headers, body: { slotDuration: 30, weekly, closedDays: [] } });
    }).its('status').should('eq', 200);
    cy.clearLocalStorage();
    login(patient).then(({ headers }) => cy.request({
      method: 'POST', url: '/api/appointments', headers,
      body: { dentist: dentistId, date, start, reason: 'Rendez-vous fictif E2E' }
    })).then(({ status, body: { appointment } }) => {
      expect(status).to.equal(201);
      expect(appointment).to.include({ date, start, status: 'confirme' });
      cy.wrap(appointment.id).as('appointmentId');
    });

    cy.clearLocalStorage();
    login(dentist);
    cy.visit('/admin/agenda');
    cy.contains('h1', 'Mon agenda').should('be.visible');
    cy.contains('button', /^Jour$/).click();
    cy.get('.time-grid').should('exist');
    for (let offset = 1; offset <= 2; offset += 1) {
      cy.get('button[aria-label="Période suivante"]').click();
      cy.get(`[data-cell="${cabinetDate(offset)} ${start}"]`).should('exist');
    }
    cy.get(`[data-cell="${date} ${start}"]`).contains('Nora E2E').should('be.visible');

    cy.clearLocalStorage();
    login(patient);
    cy.get('@appointmentId').then((id) => cy.visit(`/rendez-vous/${id}/annuler`));
    cy.contains('button', 'Confirmer l’annulation').click();
    cy.contains('[role="status"]', 'Ce rendez-vous est annulé.').should('be.visible');
  });

  it('émet une ordonnance, télécharge son PDF côté patient et vérifie sa référence publique', () => {
    const item = 'Produit fictif E2E';
    login(dentist);
    cy.visit('/admin/patients');
    cy.contains('tr', 'E2E Nora').contains('a', 'Ouvrir').click();
    cy.contains('[role="tab"]', /^Ordonnances$/).click();
    cy.contains('button', 'Nouvelle ordonnance').click();
    cy.contains('label', 'Médicament').find('input').type(item);
    cy.contains('label', 'Posologie').find('input').type('Posologie fictive');
    cy.contains('label', 'Durée').find('input').type('Durée fictive');
    cy.intercept('POST', '/api/patients/*/prescriptions').as('issuePrescription');
    cy.contains('button', 'Émettre l’ordonnance').click();

    cy.wait('@issuePrescription').then(({ response }) => {
      expect(response.statusCode).to.equal(201);
      const { prescription } = response.body;
      expect(prescription.number).to.match(/^ORD-\d{4}-\d+$/);
      expect(prescription.items[0].medication).to.equal(item);
      cy.contains('[role="status"]', prescription.number).should('be.visible');
      cy.wrap(prescription).as('prescription');
    });

    cy.clearLocalStorage();
    login(patient);
    cy.contains('h1', 'Mon dossier').should('be.visible');
    cy.get('@prescription').then(({ id, number, verificationCode }) => {
      cy.intercept('GET', `/api/me/dossier/prescriptions/${id}/pdf`).as('prescriptionPdf');
      cy.contains('summary', number).click().parent('details').within(() => {
        cy.contains('li', item).should('be.visible');
        cy.contains('button', "Télécharger l'ordonnance (PDF)").click();
      });
      cy.wait('@prescriptionPdf').then(({ response }) => {
        expect(response.statusCode).to.equal(200);
        expect(response.headers['content-type']).to.include('application/pdf');
      });
      cy.readFile(`${Cypress.config('downloadsFolder')}/ordonnance-${number}.pdf`, null, { timeout: 15000 })
        .should((pdf) => expect(pdf.subarray(0, 5).toString()).to.equal('%PDF-'));

      cy.clearLocalStorage();
      cy.visit(`/verifier-ordonnance/${verificationCode}`);
      cy.contains('h1', 'Ordonnance authentique').should('be.visible');
      cy.contains('dd', number).should('be.visible');
      cy.contains(item).should('not.exist');
    });
  });
});
