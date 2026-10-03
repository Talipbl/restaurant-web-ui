import apiClient from '../../apiClient';
import {
  type DeviceDto,
  type CreateDeviceDto,
  type UpdateDeviceDto,
  type HardwareTerminalDto,
  type CreateHardwareTerminalDto,
  type UpdateHardwareTerminalDto,
  type DeviceCommandDto,
  type SendTestCommandDto,
  normalizeDeviceKind,
  normalizeDeviceCommandStatus,
  normalizeDeviceCommandType,
} from './deviceTypes';

const DEVICES_ENDPOINT = '/devices/devices';
const TERMINALS_ENDPOINT = '/devices/hardware-terminals';
const COMMANDS_ENDPOINT = '/devices/commands';

export const deviceService = {
  /**
   * Kutuya bağlı cihazları listeler.
   */
  async getDevices(branchBoxId: string): Promise<DeviceDto[]> {
    const { data } = await apiClient.get<DeviceDto[]>(DEVICES_ENDPOINT, {
      params: { branchBoxId },
    });
    return (data || []).map((device) => ({
      ...device,
      kind: normalizeDeviceKind(device.kind),
    }));
  },

  /**
   * Tek bir cihazın detayını getirir.
   */
  async getDevice(id: string): Promise<DeviceDto> {
    const { data } = await apiClient.get<DeviceDto>(`${DEVICES_ENDPOINT}/${id}`);
    return {
      ...data,
      kind: normalizeDeviceKind(data.kind),
    };
  },

  /**
   * Yeni bir cihaz kaydı oluşturur.
   */
  async createDevice(input: CreateDeviceDto): Promise<DeviceDto> {
    const { data } = await apiClient.post<DeviceDto>(DEVICES_ENDPOINT, input);
    return {
      ...data,
      kind: normalizeDeviceKind(data.kind),
    };
  },

  /**
   * Mevcut bir cihazı günceller.
   */
  async updateDevice(id: string, input: UpdateDeviceDto): Promise<DeviceDto> {
    const { data } = await apiClient.put<DeviceDto>(`${DEVICES_ENDPOINT}/${id}`, input);
    return {
      ...data,
      kind: normalizeDeviceKind(data.kind),
    };
  },

  /**
   * Cihazı aktif veya pasife alır.
   */
  async setDeviceEnabled(id: string, isEnabled: boolean): Promise<DeviceDto> {
    const { data } = await apiClient.put<DeviceDto>(`${DEVICES_ENDPOINT}/${id}/status`, {
      isEnabled,
    });
    return {
      ...data,
      kind: normalizeDeviceKind(data.kind),
    };
  },

  /**
   * Cihaz kaydını siler.
   */
  async deleteDevice(id: string): Promise<void> {
    await apiClient.delete(`${DEVICES_ENDPOINT}/${id}`);
  },

  /**
   * Kutuya bağlı donanım terminallerini (kasa, tablet vb.) listeler.
   */
  async getTerminals(branchBoxId: string): Promise<HardwareTerminalDto[]> {
    const { data } = await apiClient.get<HardwareTerminalDto[]>(TERMINALS_ENDPOINT, {
      params: { branchBoxId },
    });
    return data || [];
  },

  /**
   * Terminal kaydı ekler.
   */
  async createTerminal(input: CreateHardwareTerminalDto): Promise<HardwareTerminalDto> {
    const { data } = await apiClient.post<HardwareTerminalDto>(TERMINALS_ENDPOINT, input);
    return data;
  },

  /**
   * Terminal kaydını günceller.
   */
  async updateTerminal(id: string, input: UpdateHardwareTerminalDto): Promise<HardwareTerminalDto> {
    const { data } = await apiClient.put<HardwareTerminalDto>(`${TERMINALS_ENDPOINT}/${id}`, input);
    return data;
  },

  /**
   * Terminal kaydını siler.
   */
  async deleteTerminal(id: string): Promise<void> {
    await apiClient.delete(`${TERMINALS_ENDPOINT}/${id}`);
  },

  /**
   * Cihaza test komutu (test fişi, çekmece açma, ödeme sınama) gönderir.
   */
  async sendTestCommand(deviceId: string, input: SendTestCommandDto): Promise<DeviceCommandDto> {
    const { data } = await apiClient.post<DeviceCommandDto>(
      `${DEVICES_ENDPOINT}/${deviceId}/test-command`,
      input
    );
    return {
      ...data,
      commandType: normalizeDeviceCommandType(data.commandType),
      status: normalizeDeviceCommandStatus(data.status),
    };
  },

  /**
   * Komutun son durumunu sorgular.
   */
  async getCommand(commandId: string): Promise<DeviceCommandDto> {
    const { data } = await apiClient.get<DeviceCommandDto>(`${COMMANDS_ENDPOINT}/${commandId}`);
    return {
      ...data,
      commandType: normalizeDeviceCommandType(data.commandType),
      status: normalizeDeviceCommandStatus(data.status),
    };
  },
};

export default deviceService;
