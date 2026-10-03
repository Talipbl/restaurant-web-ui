export type DeviceKind = 'Printer' | 'CashDrawer' | 'PaymentTerminal' | 'BarcodeScanner';

export const DEVICE_KIND_MAP: Record<string | number, DeviceKind> = {
  1: 'Printer',
  Printer: 'Printer',
  2: 'CashDrawer',
  CashDrawer: 'CashDrawer',
  3: 'PaymentTerminal',
  PaymentTerminal: 'PaymentTerminal',
  4: 'BarcodeScanner',
  BarcodeScanner: 'BarcodeScanner',
};

export function normalizeDeviceKind(kind: any): DeviceKind {
  if (kind !== null && kind !== undefined) {
    const key = String(kind);
    if (key in DEVICE_KIND_MAP) {
      return DEVICE_KIND_MAP[key];
    }
  }
  return kind as DeviceKind;
}

export type DeviceCommandType = 'Print' | 'OpenCashDrawer' | 'StartPayment';

export const DEVICE_COMMAND_TYPE_MAP: Record<string | number, DeviceCommandType> = {
  1: 'Print',
  Print: 'Print',
  2: 'OpenCashDrawer',
  OpenCashDrawer: 'OpenCashDrawer',
  3: 'StartPayment',
  StartPayment: 'StartPayment',
};

export function normalizeDeviceCommandType(type: any): DeviceCommandType {
  if (type !== null && type !== undefined) {
    const key = String(type);
    if (key in DEVICE_COMMAND_TYPE_MAP) {
      return DEVICE_COMMAND_TYPE_MAP[key];
    }
  }
  return type as DeviceCommandType;
}

export type DeviceCommandStatus =
  | 'Pending'
  | 'Claimed'
  | 'Succeeded'
  | 'Failed'
  | 'Unknown'
  | 'DeadLettered';

export const DEVICE_COMMAND_STATUS_MAP: Record<string | number, DeviceCommandStatus> = {
  1: 'Pending',
  Pending: 'Pending',
  2: 'Claimed',
  Claimed: 'Claimed',
  3: 'Succeeded',
  Succeeded: 'Succeeded',
  4: 'Failed',
  Failed: 'Failed',
  5: 'Unknown',
  Unknown: 'Unknown',
  6: 'DeadLettered',
  DeadLettered: 'DeadLettered',
};

export function normalizeDeviceCommandStatus(status: any): DeviceCommandStatus {
  if (status !== null && status !== undefined) {
    const key = String(status);
    if (key in DEVICE_COMMAND_STATUS_MAP) {
      return DEVICE_COMMAND_STATUS_MAP[key];
    }
  }
  return status as DeviceCommandStatus;
}

export interface DeviceDto {
  id: string;
  tenantId?: string | null;
  organizationUnitId: string;
  branchBoxId: string;
  kind: DeviceKind;
  name: string;
  driverKey: string;
  connectionInfo?: string | null;
  isEnabled: boolean;
  lastHealthAt?: string | null;
  lastReachable: boolean;
  lastReady: boolean;
  lastHealthDetail?: string | null;
}

export interface CreateDeviceDto {
  organizationUnitId: string;
  branchBoxId: string;
  kind: DeviceKind;
  name: string;
  driverKey: string;
  connectionInfo?: string | null;
}

export interface UpdateDeviceDto {
  name: string;
  driverKey: string;
  connectionInfo?: string | null;
  isEnabled?: boolean;
}

export interface HardwareTerminalDto {
  id: string;
  tenantId?: string | null;
  organizationUnitId: string;
  branchBoxId: string;
  name: string;
  lastSeenAt?: string | null;
  lastReportedTime?: string | null;
  lastClockSkewMilliseconds?: number | null;
  isClockSkewed: boolean;
  isEnabled: boolean;
}

export interface CreateHardwareTerminalDto {
  organizationUnitId: string;
  branchBoxId: string;
  name: string;
}

export interface UpdateHardwareTerminalDto {
  name: string;
  isEnabled?: boolean;
}

export interface DeviceCommandDto {
  id: string;
  organizationUnitId: string;
  deviceId: string;
  commandType: DeviceCommandType;
  idempotencyKey: string;
  payload: string;
  status: DeviceCommandStatus;
  attemptCount: number;
  nextAttemptAt?: string | null;
  lastError?: string | null;
  completedAt?: string | null;
}

export interface SendTestCommandDto {
  commandType: DeviceCommandType;
  testPayload?: string;
}
