import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  /** The content gets another chance when this changes. */
  resetKey: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  key: string;
  hasFailed: boolean;
}

/** Keeps the rest of the viewer working when one part of a project cannot be drawn. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { key: this.props.resetKey, hasFailed: false };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasFailed: true };
  }

  static getDerivedStateFromProps(
    { resetKey }: ErrorBoundaryProps,
    { key }: ErrorBoundaryState,
  ): ErrorBoundaryState | null {
    return key === resetKey ? null : { key: resetKey, hasFailed: false };
  }

  override render(): ReactNode {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <p className="swb-empty" role="alert">
        This part of the project cannot be shown. The other parts still work.
      </p>
    );
  }
}
