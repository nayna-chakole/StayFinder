/**
 * Health Service
 * API client methods to monitor backend and database health
 */

import api from './api.js';

export const healthService = {
  getHealth: async () => {
    return await api.get('/health');
  },
};

export default healthService;
