import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertOctagon, RefreshCw } from 'lucide-react';
import i18n from '../../lib/i18n/i18n';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: '2rem 1.5rem',
            margin: '1rem 0',
            background: 'hsl(240 10% 8%)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '16px',
            color: '#f4f4f5',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#ef4444', marginBottom: '0.75rem' }}>
            <div style={{ padding: '0.5rem', borderRadius: '50%', background: 'rgba(239, 68, 68, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertOctagon size={24} />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
              {this.props.fallbackTitle || i18n.t('ErrorBoundaryTitle', { defaultValue: 'Bu Sayfada Bir Aksaklık Oluştu' })}
            </h3>
          </div>

          <p style={{ fontSize: '0.9rem', color: '#a1a1aa', margin: '0 0 1rem 0', lineHeight: 1.5 }}>
            {i18n.t('ErrorBoundaryMessage', { defaultValue: 'Sayfa bileşeni yüklenirken beklenmeyen bir hata meydana geldi. Sol menüyü kullanarak diğer bölümlere geçiş yapabilir veya aşağıdaki buton ile yeniden deneyebilirsiniz.' })}
          </p>

          {this.state.error && (
            <div
              style={{
                padding: '0.75rem 1rem',
                background: 'hsl(240 10% 4%)',
                border: '1px solid #27272a',
                borderRadius: '8px',
                fontSize: '0.825rem',
                fontFamily: 'monospace',
                color: '#f87171',
                marginBottom: '1.25rem',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {this.state.error.message || this.state.error.toString()}
            </div>
          )}

          <button
            type="button"
            onClick={this.handleReset}
            className="btn btn-secondary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <RefreshCw size={16} />
            <span>{i18n.t('RetryScreen', { defaultValue: 'Ekranı Yeniden Dene' })}</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
