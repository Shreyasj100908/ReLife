import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('ReLife ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f8faf9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#e2e8e4] rounded-xl p-8 text-center">
            <h2 className="text-xl font-semibold text-[#111a16] mb-2">Something interrupted ReLife</h2>
            <p className="text-sm text-[#52625a] mb-6 leading-relaxed">{this.state.message}</p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-5 py-2.5 bg-[#14532d] text-white text-sm font-semibold rounded-lg hover:bg-[#114526] cursor-pointer"
            >
              Reload view
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
