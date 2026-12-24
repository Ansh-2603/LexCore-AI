import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  scope?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

function sanitizeErrorMessage(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'An unexpected error interrupted this workspace view.';
  try {
    const parsed = JSON.parse(trimmed) as { error?: string; operationType?: string; path?: string };
    if (parsed.error && typeof parsed.error === 'string') {
      const clean = parsed.error.slice(0, 220);
      return parsed.path ? `${clean} (${parsed.operationType || 'access'} on ${parsed.path})` : clean;
    }
  } catch {
    // not JSON
  }
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    return 'An unexpected service error occurred. Please reload the workspace and try again.';
  }
  return trimmed.slice(0, 320);
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: sanitizeErrorMessage(error?.message || ''),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`LexCore AI ErrorBoundary${this.props.scope ? ` (${this.props.scope})` : ''}:`, error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      const isScoped = Boolean(this.props.scope);
      return (
        <div
          className={
            isScoped
              ? 'py-16 px-4 flex items-center justify-center'
              : 'min-h-screen flex items-center justify-center bg-slate-50 px-6'
          }
        >
          <div className="max-w-lg w-full bg-white border border-zinc-200 rounded-xl p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-semibold text-slate-900">
                  {isScoped ? `${this.props.scope} interrupted` : 'Workspace interrupted'}
                </h1>
                <p className="text-xs text-zinc-500">
                  LexCore AI encountered an unexpected issue
                </p>
              </div>
            </div>
            <p className="text-sm text-zinc-600 mb-6 break-words leading-relaxed">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reload Workspace
              </button>
              {this.props.onReset && (
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-slate-800 hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  Try again
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
