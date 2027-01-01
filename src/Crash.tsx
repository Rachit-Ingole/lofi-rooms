import { Component, type ReactNode } from "react";

/** Shown in place of a blank page if something in the site breaks. */
export class Crash extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="cover">
        <div className="card" role="alert">
          <h1>Something broke</h1>
          <p>That’s our fault, not yours. Your room and tasks are saved, so reloading should bring them back.</p>
          <button className="primary" onClick={() => location.reload()}>Reload</button>
          <a className="support" href="/">Go to the front page</a>
        </div>
      </main>
    );
  }
}
