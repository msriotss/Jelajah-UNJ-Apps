import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Terjadi kesalahan pada aplikasi:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="w-full max-w-[420px] rounded-3xl unj-card-lg bg-[var(--bg-surface)] p-6 text-center">
            <h1 className="font-display text-2xl font-bold mb-2 hand-drawn-wobble">
              Ups, ada kendala kecil
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              Halaman sempat mengalami gangguan. Coba muat ulang untuk melanjutkan perjalananmu.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="unj-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-2xl bg-[var(--kuning)] text-[var(--text-on-kuning)] font-bold text-sm"
            >
              <RefreshCw className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
