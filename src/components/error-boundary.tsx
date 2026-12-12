import { Component, type ErrorInfo, type ReactNode } from "react";

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled application error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-slate-200 p-6 text-center text-slate-800">
          <h1 className="text-2xl font-bold">Something went wrong</h1>
          <p className="text-sm">Please reload the page to continue.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-slate-100 px-4 py-2 font-semibold transition-colors duration-300 hover:bg-slate-50"
          >
            Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
