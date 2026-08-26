import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './components/common/ErrorBoundary.tsx'

// Razor login/logout akışı (bkz. FED-160) bu sekmeyi tam sayfa yönlendirmeyle backend'e gönderip geri getiriyor.
// Bazı tarayıcılar bu dönüşte gerçek bir yeniden yükleme yapmak yerine sekmeyi
// back/forward cache'ten (bfcache) DONMUŞ eski JS durumuyla geri yüklüyor — bu durumda
// router/auth state, çıkıştan/girişten ÖNCEKİ hâliyle "takılı" kalır ve uygulama
// kendini toparlayamaz (yeni bir sekme açmanın neden çalıştığını açıklar: taze JS state).
// event.persisted === true, sayfanın bfcache'ten geldiğini gösterir; bu durumda zorla
// gerçek bir yeniden yükleme tetikleyip taze bir modül/auth state garanti ediyoruz.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

