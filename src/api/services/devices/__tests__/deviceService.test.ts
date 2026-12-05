import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../../../apiClient';
import { deviceService } from '../deviceService';
import {
  normalizeDeviceKind,
  normalizeDeviceCommandType,
  normalizeDeviceCommandStatus,
  type CreateDeviceDto,
  type SendTestCommandDto,
} from '../deviceTypes';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('deviceTypes normalizers (FED-179)', () => {
  it('normalizes device kinds correctly', () => {
    expect(normalizeDeviceKind(1)).toBe('Printer');
    expect(normalizeDeviceKind('2')).toBe('CashDrawer');
    expect(normalizeDeviceKind('PaymentTerminal')).toBe('PaymentTerminal');
    expect(normalizeDeviceKind(4)).toBe('BarcodeScanner');
  });

  it('normalizes command types correctly', () => {
    expect(normalizeDeviceCommandType(1)).toBe('Print');
    expect(normalizeDeviceCommandType(2)).toBe('OpenCashDrawer');
    expect(normalizeDeviceCommandType('3')).toBe('StartPayment');
  });

  it('normalizes command statuses correctly', () => {
    expect(normalizeDeviceCommandStatus(1)).toBe('Pending');
    expect(normalizeDeviceCommandStatus(2)).toBe('Claimed');
    expect(normalizeDeviceCommandStatus(3)).toBe('Succeeded');
    expect(normalizeDeviceCommandStatus(4)).toBe('Failed');
    expect(normalizeDeviceCommandStatus(5)).toBe('Unknown');
    expect(normalizeDeviceCommandStatus(6)).toBe('DeadLettered');
  });
});

describe('deviceService (FED-179)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls getDevices with branchBoxId and normalizes kind', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [
        {
          id: 'dev-1',
          name: 'Printer 1',
          kind: 1, // numeric enum
          driverKey: 'escpos-network',
          isEnabled: true,
          lastReachable: true,
          lastReady: true,
        },
      ],
    });

    const result = await deviceService.getDevices('box-123');
    expect(apiClient.get).toHaveBeenCalledWith('/devices/devices', {
      params: { branchBoxId: 'box-123' },
    });
    expect(result[0].kind).toBe('Printer');
  });

  it('creates device with POST request', async () => {
    const input: CreateDeviceDto = {
      organizationUnitId: 'ou-1',
      branchBoxId: 'box-1',
      kind: 'CashDrawer',
      name: 'Drawer 1',
      driverKey: 'generic-drawer',
    };

    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { id: 'dev-2', ...input },
    });

    const result = await deviceService.createDevice(input);
    expect(apiClient.post).toHaveBeenCalledWith('/devices/devices', input);
    expect(result.id).toBe('dev-2');
    expect(result.kind).toBe('CashDrawer');
  });

  it('sends test command and normalizes response status', async () => {
    const testInput: SendTestCommandDto = {
      commandType: 'Print',
      testPayload: 'TEST_KITCHEN_1',
    };

    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        id: 'cmd-1',
        organizationUnitId: 'ou-1',
        deviceId: 'dev-1',
        commandType: 1,
        idempotencyKey: 'idem-123',
        payload: '{"test":true}',
        status: 1, // Pending
        attemptCount: 0,
      },
    });

    const res = await deviceService.sendTestCommand('dev-1', testInput);
    expect(apiClient.post).toHaveBeenCalledWith('/devices/devices/dev-1/test-command', testInput);
    expect(res.commandType).toBe('Print');
    expect(res.status).toBe('Pending');
  });

  it('fetches hardware terminals for box', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [
        {
          id: 'term-1',
          name: 'Kasa 1',
          isEnabled: true,
          isClockSkewed: false,
        },
      ],
    });

    const list = await deviceService.getTerminals('box-1');
    expect(apiClient.get).toHaveBeenCalledWith('/devices/hardware-terminals', {
      params: { branchBoxId: 'box-1' },
    });
    expect(list.length).toBe(1);
    expect(list[0].name).toBe('Kasa 1');
  });
});
