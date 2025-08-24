// src/environments/environment.staging.ts (Staging/Test)
export const environment = {
  production: false,
  apiUrl: 'https://staging-api.fajma.com/api', // Votre serveur de staging
  appName: 'FAJMA Backoffice (Staging)',
  version: '1.0.0-staging',
  
  // Configuration API Laravel
  api: {
    baseUrl: 'https://staging-api.fajma.com/api',
    timeout: 30000,
    retryAttempts: 3,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    }
  },

  // Configuration Auth JWT
  auth: {
    tokenKey: 'fajma_admin_token_staging',
    refreshTokenKey: 'fajma_admin_refresh_token_staging',
    tokenExpiryKey: 'fajma_admin_token_expiry_staging',
    loginUrl: '/login',
    logoutUrl: '/logout',
    refreshUrl: '/refresh'
  },

  // Configuration des cartes
  cards: {
    cacheTimeout: 300000, // 5 minutes
    maxRetryAttempts: 3,
    defaultPageSize: 20,
    cardNumberPrefix: 'FAJMA'
  },

  // Configuration des notifications Material
  notifications: {
    duration: {
      success: 5000,
      error: 8000,
      warning: 6000,
      info: 4000
    },
    position: {
      horizontal: 'end',
      vertical: 'top'
    }
  },

  // Endpoints API
  endpoints: {
    auth: '/auth',
    cards: '/cards',
    users: '/users',
    transactions: '/transactions',
    logs: '/logs',
    dashboard: '/dashboard'
  },

  // Configuration backoffice
  backoffice: {
    itemsPerPage: [10, 20, 50, 100],
    defaultItemsPerPage: 20,
    autoRefreshInterval: 30000, // 30 secondes
    enableAutoRefresh: true
  },

  // Configuration staging
  debug: true,
  logLevel: 'info',
  enableMockData: false
};