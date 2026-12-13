import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  moduleName: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Remote module failed to mount' };
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  public override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex max-w-2xl flex-col gap-3 rounded-card border border-line p-6 text-ink" role="alert">
        <div className="flex items-center gap-3 text-act">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">{this.props.moduleName} could not open</h2>
        </div>
        <p className="text-sm text-muted">The other apps keep working. Try again, or come back to it later.</p>
        <p className="font-mono text-xs text-muted">{this.state.message}</p>
        <div>
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex h-11 items-center gap-2 rounded-btn bg-brand px-[18px] text-sm font-medium text-white hover:bg-brand-dark"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    );
  }
}
