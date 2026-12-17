import React from "react";

interface PageErrorBoundaryProps {
  resetKey?: string;
  children: React.ReactNode;
}

interface PageErrorBoundaryState {
  error: Error | null;
}

/** Keeps one broken page from replacing the whole app with a blank screen. */
export class PageErrorBoundary extends React.Component<PageErrorBoundaryProps, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): PageErrorBoundaryState {
    return { error };
  }

  componentDidUpdate(prev: PageErrorBoundaryProps) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <h2 className="text-xl font-bold mb-2" style={{ fontFamily: "'Libre Baskerville', serif" }}>
          This page could not be shown
        </h2>
        <p className="text-sm text-muted-foreground mb-4">
          Saved course data was incomplete. The rest of Green Guardian is still available.
        </p>
        <button
          type="button"
          onClick={() => this.setState({ error: null })}
          className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
          style={{ background: "#228B22" }}
        >
          Try this page again
        </button>
      </div>
    );
  }
}
