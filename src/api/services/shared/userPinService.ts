import apiClient from '../../apiClient';

export interface PinStatusDto {
  hasPin: boolean;
}

export interface SetInitialPinDto {
  pin: string;
}

export interface ChangePinDto {
  currentPin: string;
  newPin: string;
}

const ENDPOINT = '/shared/user-pin';

export const userPinService = {
  async getStatus(): Promise<PinStatusDto> {
    const { data } = await apiClient.get<PinStatusDto>(`${ENDPOINT}/status`);
    return data;
  },

  async setInitialPin(input: SetInitialPinDto): Promise<void> {
    await apiClient.post(`${ENDPOINT}/set-initial`, input);
  },

  async changePin(input: ChangePinDto): Promise<void> {
    await apiClient.post(`${ENDPOINT}/change`, input);
  },

  /** bkz. REST-233 - "PIN'imi unuttum" akışı: mevcut PIN istemez, yalnızca tam giriş sonrası çağrılmalı. */
  async resetPin(input: SetInitialPinDto): Promise<void> {
    await apiClient.post(`${ENDPOINT}/reset`, input);
  },
};

export default userPinService;
