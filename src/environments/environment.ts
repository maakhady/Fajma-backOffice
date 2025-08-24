// src/environments/environment.ts (Développement)
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8000/api',
  appName: 'FAJMA Backoffice',
  version: '1.0.0',
  
  // Configuration API Laravel
  api: {
    baseUrl: 'http://localhost:8000/api',
    timeout: 30000,
    retryAttempts: 3,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    }
  },

  // Configuration Auth JWT
  auth: {
    tokenKey: 'fajma_admin_token',
    refreshTokenKey: 'fajma_admin_refresh_token',
    tokenExpiryKey: 'fajma_admin_token_expiry',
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
    dashboard: '/dashboard',
    
  },

  // Configuration backoffice
  backoffice: {
    itemsPerPage: [10, 20, 50, 100],
    defaultItemsPerPage: 20,
    autoRefreshInterval: 30000, // 30 secondes
    enableAutoRefresh: true
  },

  // Configuration développement
  debug: true,
  logLevel: 'debug',
  enableMockData: false
};