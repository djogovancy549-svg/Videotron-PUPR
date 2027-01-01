import {Component, ErrorInfo, ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan saat menampilkan videotron.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Videotron render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#080C12] px-6 text-center text-white">
          <p className="text-xs font-semibold tracking-wider text-amber-400">
            Pemulihan Tampilan
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold text-white">
            Layar Videotron Mengalami Kendala
          </h1>
          <p className="mt-3 max-w-md text-sm text-slate-300 leading-relaxed">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#0B0F14] hover:bg-amber-400 transition-colors cursor-pointer"
          >
            Muat Ulang Layar
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
