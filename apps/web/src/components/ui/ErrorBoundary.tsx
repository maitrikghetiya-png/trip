import React from 'react';
import { Alert, Button } from './primitives';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 max-w-xl mx-auto">
          <Alert tone="error" title="Something went wrong">
            <p className="mb-3">{this.state.message}</p>
            <Button size="sm" onClick={() => this.setState({ hasError: false, message: '' })}>
              Try Again
            </Button>
          </Alert>
        </div>
      );
    }
    return this.props.children;
  }
}
