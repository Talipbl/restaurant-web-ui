import React, { useEffect, useRef, useState } from 'react';
import { handleLogoutCallback } from './authService';

const LogoutCallback: React.FC = () => {
  const hasRunRef = useRef(false);
  const [hasCallbackError, setHasCallbackError] = useState(false);

  useEffect(() => {
    if (hasRunRef.current) return;
    hasRunRef.current = true;

    handleLogoutCallback()
      .catch((err) => {
        // OIDC istemcisi kullanıcıyı logout isteği başlarken yerel depodan siler.
        // Callback state'i eksik olsa dahi login ekranına dönmek güvenlidir.
        console.error('OIDC logout callback hatası:', err);
        setHasCallbackError(true);
      })
      .finally(() => {
        window.location.replace('/login');
      });
  }, []);

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      height: '100vh', gap: '1rem', color: '#a1a1aa', background: 'hsl(240 10% 3.9%)',
    }}>
      <div style={{
        width: '40px', height: '40px', border: '3px solid #27272a', borderTop: '3px solid #10b981',
        borderRadius: '50%', animation: 'spin 0.8s linear infinite',
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <p>{hasCallbackError ? 'Çıkış tamamlanıyor...' : 'Oturum kapatılıyor...'}</p>
    </div>
  );
};

export default LogoutCallback;
