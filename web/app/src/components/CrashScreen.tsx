import { Component, type ReactNode } from "react";
import type { Report } from "../lib/error-report";

/** Instead of a white page when something outside the router breaks. */
export class CrashScreen extends Component<{ report: Report; children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override componentDidCatch(error: unknown) {
    void this.props.report(error, "render");
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="shell">
        <div className="state" role="alert">
          <h2>Səhifəni açmaq alınmadı</h2>
          <p>Səhifəni yeniləyin. Problem təkrarlanarsa, support@dropy.az ünvanına yazın.</p>
          <a className="btn btn-dark" href="/endirimler/">
            Endirimlərin siyahısı
          </a>
        </div>
      </div>
    );
  }
}
