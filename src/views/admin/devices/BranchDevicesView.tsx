import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  HardDrive,
  RefreshCw,
  Search,
  Plus,
  Monitor,
  Printer,
  ChevronDown,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { PageHeader } from '../../../components/common/PageHeader';
import {
  branchBoxService,
  type BranchBoxDto,
} from '../../../api/services/devices/branchBoxService';
import {
  deviceService,
} from '../../../api/services/devices/deviceService';
import type {
  DeviceDto,
  HardwareTerminalDto,
  CreateDeviceDto,
  UpdateDeviceDto,
  CreateHardwareTerminalDto,
  UpdateHardwareTerminalDto,
} from '../../../api/services/devices/deviceTypes';
import { parseApiError } from '../../../utils/apiErrorHandler';
import BranchDeviceOverviewCard from './components/BranchDeviceOverviewCard';
import DeviceListTable from './components/DeviceListTable';
import HardwareTerminalTable from './components/HardwareTerminalTable';
import DeviceFormDrawer from './components/DeviceFormDrawer';
import TerminalFormDrawer from './components/TerminalFormDrawer';
import DeviceTestCommandModal from './components/DeviceTestCommandModal';

type ActiveTab = 'devices' | 'terminals';

export const BranchDevicesView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canManage = isGranted('Devices.BranchBoxes');

  // Kutular state'i
  const [boxes, setBoxes] = useState<BranchBoxDto[]>([]);
  const [selectedBoxId, setSelectedBoxId] = useState<string>('');
  const [loadingBoxes, setLoadingBoxes] = useState<boolean>(true);

  // Aktif sekme: 'devices' | 'terminals'
  const [activeTab, setActiveTab] = useState<ActiveTab>('devices');

  // Cihazlar ve Terminaller state'i
  const [devices, setDevices] = useState<DeviceDto[]>([]);
  const [terminals, setTerminals] = useState<HardwareTerminalDto[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Arama filtresi
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Drawers
  const [deviceDrawerOpen, setDeviceDrawerOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<DeviceDto | null>(null);

  const [terminalDrawerOpen, setTerminalDrawerOpen] = useState(false);
  const [selectedTerminal, setSelectedTerminal] = useState<HardwareTerminalDto | null>(null);

  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testDevice, setTestDevice] = useState<DeviceDto | null>(null);

  const lRef = useRef(l);
  lRef.current = l;

  // Seçili şube kutusu nesnesi
  const currentBox = useMemo(() => {
    return boxes.find((b) => b.id === selectedBoxId) || null;
  }, [boxes, selectedBoxId]);

  // Kutuları yükle
  const loadBoxes = useCallback(async () => {
    setLoadingBoxes(true);
    setErrorMsg(null);
    try {
      const data = await branchBoxService.getList();
      const list = data || [];
      setBoxes(list);
      if (list.length > 0) {
        setSelectedBoxId((prev) => (prev && list.some((b) => b.id === prev) ? prev : list[0].id));
      }
    } catch (err: any) {
      const parsed = parseApiError(err, lRef.current('FailedToLoadBranchBoxes', 'Şube kutuları yüklenirken hata oluştu.'));
      setErrorMsg(parsed.message);
    } finally {
      setLoadingBoxes(false);
    }
  }, []);

  useEffect(() => {
    void loadBoxes();
  }, [loadBoxes]);

  // Seçili kutunun cihazlarını ve terminallerini yükle
  const loadBoxData = useCallback(async (boxId: string) => {
    if (!boxId) return;
    setLoadingData(true);
    setErrorMsg(null);
    try {
      const [devList, termList] = await Promise.all([
        deviceService.getDevices(boxId).catch(() => []),
        deviceService.getTerminals(boxId).catch(() => []),
      ]);
      setDevices(devList);
      setTerminals(termList);
    } catch (err: any) {
      const parsed = parseApiError(err, lRef.current('FailedToLoadDevices', 'Cihazlar yüklenirken bir hata oluştu.'));
      setErrorMsg(parsed.message);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (selectedBoxId) {
      void loadBoxData(selectedBoxId);
    } else {
      setDevices([]);
      setTerminals([]);
    }
  }, [selectedBoxId, loadBoxData]);

  // Arama filtreleme
  const filteredDevices = useMemo(() => {
    if (!searchQuery.trim()) return devices;
    const q = searchQuery.toLowerCase();
    return devices.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.driverKey.toLowerCase().includes(q) ||
        (d.connectionInfo && d.connectionInfo.toLowerCase().includes(q))
    );
  }, [devices, searchQuery]);

  const filteredTerminals = useMemo(() => {
    if (!searchQuery.trim()) return terminals;
    const q = searchQuery.toLowerCase();
    return terminals.filter((t) => t.name.toLowerCase().includes(q));
  }, [terminals, searchQuery]);

  // Cihaz Eylemleri
  const handleOpenAddDevice = () => {
    setSelectedDevice(null);
    setDeviceDrawerOpen(true);
  };

  const handleOpenEditDevice = (device: DeviceDto) => {
    setSelectedDevice(device);
    setDeviceDrawerOpen(true);
  };

  const handleSaveDevice = async (input: CreateDeviceDto | UpdateDeviceDto, isEdit: boolean) => {
    if (isEdit && selectedDevice) {
      await deviceService.updateDevice(selectedDevice.id, input as UpdateDeviceDto);
    } else {
      await deviceService.createDevice(input as CreateDeviceDto);
    }
    if (selectedBoxId) {
      await loadBoxData(selectedBoxId);
    }
  };

  const handleToggleDeviceStatus = async (device: DeviceDto) => {
    try {
      await deviceService.setDeviceEnabled(device.id, !device.isEnabled);
      if (selectedBoxId) await loadBoxData(selectedBoxId);
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'İşlem başarısız oldu.'));
      setErrorMsg(parsed.message);
    }
  };

  const handleDeleteDevice = async (device: DeviceDto) => {
    if (!window.confirm(l('ConfirmDeleteDevice', 'Bu cihazı silmek istediğinize emin misiniz?'))) {
      return;
    }
    try {
      await deviceService.deleteDevice(device.id);
      if (selectedBoxId) await loadBoxData(selectedBoxId);
    } catch (err: any) {
      const parsed = parseApiError(err, l('DeleteFailed', 'Silme işlemi başarısız oldu.'));
      setErrorMsg(parsed.message);
    }
  };

  const handleOpenTestCommand = (device: DeviceDto) => {
    setTestDevice(device);
    setTestModalOpen(true);
  };

  // Terminal Eylemleri
  const handleOpenAddTerminal = () => {
    setSelectedTerminal(null);
    setTerminalDrawerOpen(true);
  };

  const handleOpenEditTerminal = (terminal: HardwareTerminalDto) => {
    setSelectedTerminal(terminal);
    setTerminalDrawerOpen(true);
  };

  const handleSaveTerminal = async (input: CreateHardwareTerminalDto | UpdateHardwareTerminalDto, isEdit: boolean) => {
    if (isEdit && selectedTerminal) {
      await deviceService.updateTerminal(selectedTerminal.id, input as UpdateHardwareTerminalDto);
    } else {
      await deviceService.createTerminal(input as CreateHardwareTerminalDto);
    }
    if (selectedBoxId) {
      await loadBoxData(selectedBoxId);
    }
  };

  const handleToggleTerminalStatus = async (terminal: HardwareTerminalDto) => {
    try {
      await deviceService.updateTerminal(terminal.id, {
        name: terminal.name,
        isEnabled: !terminal.isEnabled,
      });
      if (selectedBoxId) await loadBoxData(selectedBoxId);
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'İşlem başarısız oldu.'));
      setErrorMsg(parsed.message);
    }
  };

  const handleDeleteTerminal = async (terminal: HardwareTerminalDto) => {
    if (!window.confirm(l('ConfirmDeleteTerminal', 'Bu terminali silmek istediğinize emin misiniz?'))) {
      return;
    }
    try {
      await deviceService.deleteTerminal(terminal.id);
      if (selectedBoxId) await loadBoxData(selectedBoxId);
    } catch (err: any) {
      const parsed = parseApiError(err, l('DeleteFailed', 'Silme işlemi başarısız oldu.'));
      setErrorMsg(parsed.message);
    }
  };

  return (
    <div className="view-container">
      <PageHeader
        icon={Printer}
        title={l('DevicesTitle', 'Şube Cihazları & Terminaller')}
        description={l(
          'DevicesSubtitle',
          'Şube kutusu, bağlı terminaller, yazıcılar ve çevre birimlerinin yönetimi'
        )}
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                void loadBoxes();
                if (selectedBoxId) void loadBoxData(selectedBoxId);
              }}
              disabled={loadingBoxes || loadingData}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.85rem',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={15} className={loadingBoxes || loadingData ? 'animate-spin' : ''} />
              {l('Refresh', 'Yenile')}
            </button>

            {canManage && activeTab === 'devices' && currentBox && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleOpenAddDevice}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 1rem',
                  borderRadius: '6px',
                  backgroundColor: 'var(--color-primary, #3b82f6)',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Plus size={16} />
                {l('AddDevice', 'Yeni Cihaz Ekle')}
              </button>
            )}

            {canManage && activeTab === 'terminals' && currentBox && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleOpenAddTerminal}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 1rem',
                  borderRadius: '6px',
                  backgroundColor: 'var(--color-primary, #3b82f6)',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Plus size={16} />
                {l('AddTerminal', 'Yeni Terminal Ekle')}
              </button>
            )}
          </div>
        }
      />

      {errorMsg && (
        <div
          className="alert alert-danger"
          style={{
            marginBottom: '1rem',
            padding: '0.85rem 1rem',
            borderRadius: '6px',
            backgroundColor: 'var(--color-danger-subtle, rgba(239, 68, 68, 0.1))',
            color: 'var(--color-danger, #dc2626)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Şube Kutusu Seçim Çubuğu */}
      {boxes.length > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '8px',
          }}
        >
          <HardDrive size={18} style={{ color: 'var(--color-primary)' }} />
          <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{l('SelectBranchBox', 'Şube Kutusu')}:</span>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <select
              value={selectedBoxId}
              onChange={(e) => setSelectedBoxId(e.target.value)}
              className="form-control"
              style={{
                padding: '0.4rem 2rem 0.4rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                fontWeight: 500,
                fontSize: '0.85rem',
                appearance: 'none',
                backgroundColor: 'var(--color-bg-surface)',
                cursor: 'pointer',
              }}
            >
              {boxes.map((box) => (
                <option key={box.id} value={box.id}>
                  {box.name} ({box.organizationUnitName || l('ActiveBranch', 'Aktif Şube')})
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              style={{
                position: 'absolute',
                right: '0.6rem',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
                color: 'var(--color-text-muted)',
              }}
            />
          </div>
        </div>
      )}

      {/* Kutu Özeti Kartı */}
      <BranchDeviceOverviewCard box={currentBox} loading={loadingBoxes} />

      {/* Segmented Sekmeler ve Arama Çubuğu */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '1rem',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            backgroundColor: 'var(--color-bg-subtle, #f3f4f6)',
            padding: '0.25rem',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('devices')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 1rem',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: activeTab === 'devices' ? 'var(--color-bg-surface, #fff)' : 'transparent',
              boxShadow: activeTab === 'devices' ? 'var(--shadow-sm)' : 'none',
              color: activeTab === 'devices' ? 'var(--color-text)' : 'var(--color-text-muted)',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease-in-out',
            }}
          >
            <Printer size={15} />
            {l('DevicesTab', 'Bağlı Cihazlar')} ({devices.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('terminals')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 1rem',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: activeTab === 'terminals' ? 'var(--color-bg-surface, #fff)' : 'transparent',
              boxShadow: activeTab === 'terminals' ? 'var(--shadow-sm)' : 'none',
              color: activeTab === 'terminals' ? 'var(--color-text)' : 'var(--color-text-muted)',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease-in-out',
            }}
          >
            <Monitor size={15} />
            {l('TerminalsTab', 'Terminaller')} ({terminals.length})
          </button>
        </div>

        {/* Arama Alanı */}
        <div style={{ position: 'relative', width: '280px' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-text-muted)',
            }}
          />
          <input
            type="text"
            className="form-control"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={l('Search', 'Ara...')}
            style={{
              width: '100%',
              paddingLeft: '2.25rem',
              paddingRight: '0.75rem',
              paddingTop: '0.45rem',
              paddingBottom: '0.45rem',
              borderRadius: '6px',
              border: '1px solid var(--color-border)',
              fontSize: '0.85rem',
            }}
          />
        </div>
      </div>

      {/* Tab İçerikleri */}
      {activeTab === 'devices' ? (
        <DeviceListTable
          devices={filteredDevices}
          loading={loadingData}
          onEdit={handleOpenEditDevice}
          onToggleStatus={handleToggleDeviceStatus}
          onDelete={handleDeleteDevice}
          onTestCommand={handleOpenTestCommand}
        />
      ) : (
        <HardwareTerminalTable
          terminals={filteredTerminals}
          loading={loadingData}
          onEdit={handleOpenEditTerminal}
          onToggleStatus={handleToggleTerminalStatus}
          onDelete={handleDeleteTerminal}
        />
      )}

      {/* Çekmeceler & Modallar */}
      {currentBox && (
        <>
          <DeviceFormDrawer
            isOpen={deviceDrawerOpen}
            onClose={() => setDeviceDrawerOpen(false)}
            device={selectedDevice}
            branchBoxId={currentBox.id}
            organizationUnitId={currentBox.organizationUnitId}
            onSave={handleSaveDevice}
          />

          <TerminalFormDrawer
            isOpen={terminalDrawerOpen}
            onClose={() => setTerminalDrawerOpen(false)}
            terminal={selectedTerminal}
            branchBoxId={currentBox.id}
            organizationUnitId={currentBox.organizationUnitId}
            onSave={handleSaveTerminal}
          />

          <DeviceTestCommandModal
            isOpen={testModalOpen}
            onClose={() => setTestModalOpen(false)}
            device={testDevice}
          />
        </>
      )}
    </div>
  );
};

export default BranchDevicesView;
