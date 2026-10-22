import React, { useState, useEffect, useCallback } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

/**
 * Operasyon ve Depo/Lojistik üst barlarının ortak tam ekran (kiosk) düğmesi.
 */
export const FullscreenToggle: React.FC = () => {
  const { l } = useLocalization();
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Tarayıcı izin vermeyebilir
    }
  }, []);

  return (
    <button
      type="button"
      className="operational-icon-btn operational-fullscreen-btn hidden sm:flex"
      onClick={toggleFullscreen}
      title={isFullscreen ? l('ExitFullscreen', 'Tam Ekrandan Çık') : l('Fullscreen', 'Tam Ekran (Kiosk)')}
      aria-label="Toggle Fullscreen"
      data-testid="operational-fullscreen-btn"
    >
      {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
    </button>
  );
};

export default FullscreenToggle;
