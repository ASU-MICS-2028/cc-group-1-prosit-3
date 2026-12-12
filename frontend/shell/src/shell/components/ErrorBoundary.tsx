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
      <div className="rounded-xl border border-rose-500/30 bg-[#0B1221] p-6 text-slate-200">
        <div className="flex items-center gap-3 text-rose-400">
          <AlertTriangle className="h-5 w-5" />
          <h2 className="text-base font-semibold">
            {this.props.moduleName} is temporarily unavailable
          </h2>
        </div>
        <p className="mt-2 font-mono text-xs text-slate-400">{this.state.message}</p>
        <p className="mt-2 text-xs text-slate-400">
          Fault isolation active: other SmartCity Accra modules remain unaffected.
        </p>
        <button
          type="button"
          onClick={this.handleRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Mount
        </button>
      </div>
    );
  }
}
