// src/environments/environment.interface.ts
export interface Environment {
  production: boolean;
  apiUrl: string;
  appName: string;
  version: string;
  
  api: {
    baseUrl: string;
    timeout: number;
    retryAttempts: number;
  };

  auth: {
    tokenKey: string;
    refreshTokenKey: string;
    tokenExpiryKey: string;
  };

  cards: {
    cacheTimeout: number;
    maxRetryAttempts: number;
    defaultPageSize: number;
  };

  notifications: {
    duration: {
      success: number;
      error: number;
      warning: number;
      info: number;
    };
    position: {
      horizontal: 'start' | 'center' | 'end' | 'left' | 'right';
      vertical: 'top' | 'bottom';
    };
  };

  endpoints: {
    auth: string;
    cards: string;
    users: string;
    transactions: string;
  };

  debug: boolean;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

// Puis dans vos fichiers environment, vous pouvez typer :
// export const environment: Environment = { ... }