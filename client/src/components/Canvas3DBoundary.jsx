import { Component } from 'react';

/**
 * Error boundary wrapping lazy Three.js / R3F canvases so unsupported GPUs,
 * lost WebGL contexts, or chunk load failures gracefully render the 2D fallback.
 */
export default class Canvas3DBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}
