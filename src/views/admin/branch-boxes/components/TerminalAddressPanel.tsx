import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { MonitorSmartphone } from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';

interface TerminalAddressPanelProps {
  addresses?: string[] | null;
}

/**
 * Terminal tarayıcısının açacağı kutu adresi. Kutunun birden fazla yerel ağ adresi olabilir:
 * hepsi metin olarak listelenir, QR kodu ilk adresi taşır. Kutu adresini henüz bildirmediyse
 * QR yerine açıklama gösterilir.
 */
export const TerminalAddressPanel: React.FC<TerminalAddressPanelProps> = ({ addresses }) => {
  const { l } = useLocalization();
  const list = addresses ?? [];

  return (
    <div
      data-testid="terminal-address-panel"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3"
    >
      <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
        <MonitorSmartphone size={16} className="text-sky-500" />
        <span>{l('TerminalAddress', 'Terminal Adresi')}</span>
      </h3>

      {list.length === 0 ? (
        <p data-testid="terminal-address-empty" className="text-xs text-slate-500 dark:text-slate-400">
          {l(
            'TerminalAddressUnknown',
            'Kutu adresini henüz bildirmedi. Kutu buluta bağlandığında adres ve QR kodu burada görünür.'
          )}
        </p>
      ) : (
        <div className="flex flex-col sm:flex-row gap-4 items-start">
          <div data-testid="terminal-address-qr" data-value={list[0]} className="p-2 bg-white rounded-xl border border-slate-200">
            <QRCodeSVG value={list[0]} size={128} />
          </div>
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {l('TerminalAddressHint', 'Terminalin kamerasıyla QR kodunu okutun ya da adresi tarayıcıya yazın.')}
            </p>
            <ul className="space-y-1">
              {list.map((address) => (
                <li
                  key={address}
                  data-testid="terminal-address-item"
                  className="font-mono text-xs text-slate-800 dark:text-slate-200 break-all"
                >
                  {address}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default TerminalAddressPanel;
