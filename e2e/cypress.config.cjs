const { defineConfig } = require('cypress');

module.exports = defineConfig({
  video: false,
  viewportWidth: 1440,
  viewportHeight: 900,
  e2e: {
    baseUrl: 'http://127.0.0.1:8080',
    supportFile: false,
    specPattern: 'cypress/**/*.cy.js'
  }
});
