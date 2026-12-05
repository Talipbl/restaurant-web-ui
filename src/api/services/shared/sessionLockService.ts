import apiClient from '../../apiClient';

const ENDPOINT = '/shared/session-lock';

export const sessionLockService = {
  async lock(): Promise<void> {
    await apiClient.post(`${ENDPOINT}/lock`);
  },

  async unlock(pin: string): Promise<void> {
    await apiClient.post(`${ENDPOINT}/unlock`, { pin });
  },
};

export default sessionLockService;
