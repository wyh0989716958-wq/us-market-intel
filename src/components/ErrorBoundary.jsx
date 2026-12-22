import { Component } from 'react';

// V2: one broken panel must not blank the whole dashboard.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(`[${this.props.name}]`, error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="panel p-4 text-sm text-red-300">
          「{this.props.name}」載入失敗：{this.state.error.message}
          <button className="ml-2 underline" onClick={() => this.setState({ error: null })}>重試</button>
        </div>
      );
    }
    return this.props.children;
  }
}
