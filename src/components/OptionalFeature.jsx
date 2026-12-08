import { Component, Suspense } from 'react';

export default class OptionalFeature extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    const { name, fallback, children } = this.props;
    if (this.state.failed)
      return (
        <p role="alert">{name} unavailable. Save your project before reloading to try again.</p>
      );
    return <Suspense fallback={fallback}>{children}</Suspense>;
  }
}
