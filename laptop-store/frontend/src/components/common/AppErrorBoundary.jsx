import { Component } from "react";

// Unexpected render/chunk failure: show a safe fallback instead of a blank page.
// Reload is manual.
export default class AppErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="page-width catalog-error-fallback" role="alert">
      <h1>Không thể hiển thị trang</h1>
      <p>Vui lòng kiểm tra kết nối rồi tải lại.</p>
      <button className="button button--primary" type="button" onClick={() => window.location.reload()}>Tải lại trang</button>
      <p><a href="/">Về trang chủ</a></p>
    </main>;
  }
}
