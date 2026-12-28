import { Component, type ErrorInfo, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="max-w-prose space-y-4 py-10" role="alert">
        <h1>यह पेज नहीं खुला / This page did not open</h1>
        <button className="btn btn-primary" onClick={() => location.reload()}>फिर से खोलें / Reload</button>
      </div>
    );
  }
}
