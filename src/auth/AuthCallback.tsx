import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { handleAuthCallback } from './authService';
import { useLocalization } from '../context/AbpContext';

const AuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const { l } = useLocalization();
  const [error, setError] = useState<string | null>(null);
  // StrictMode bu component'i dev modda iki kez mount eder; authorization code
  // tek kullanımlıktır, bu yüzden exchange isteğinin yalnızca bir kez atılmasını garanti ediyoruz.
  const hasRunRef = useRef(false);

  useEffect(() => {
    if (hasRunRef.current) {
      return;
    }
    hasRunRef.current = true;

    handleAuthCallback()
      .then(() => {
        navigate({ to: '/', replace: true });
      })
      .catch((err) => {
        console.error('Auth callback hatası:', err);
        setError(l('AuthCallbackError', 'Kimlik doğrulama sırasında bir hata oluştu. Lütfen tekrar giriş yapmayı deneyin.'));
      });
  }, [navigate, l]);

  if (error) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        gap: '1rem',
        fontFamily: 'var(--font-sans, sans-serif)',
        color: '#ef4444'
      }}>
        <p style={{ fontSize: '1.1rem' }}>{error}</p>
        <button
          onClick={() => window.location.href = '/'}
          style={{
            padding: '0.625rem 1.5rem',
            background: '#10b981',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 600
          }}
        >
          {l('BackToHome', 'Ana Sayfaya Dön')}
        </button>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      gap: '1rem',
      fontFamily: 'var(--font-sans, sans-serif)',
      color: '#a1a1aa'
    }}>
      <div style={{
        width: '40px',
        height: '40px',
        border: '3px solid #27272a',
        borderTop: '3px solid #10b981',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite'
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <p>{l('VerifyingLogin', 'Giriş doğrulanıyor...')}</p>
    </div>
  );
};

export default AuthCallback;
