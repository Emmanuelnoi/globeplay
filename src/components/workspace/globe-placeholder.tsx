import { Crosshair, MousePointer2, Orbit, ZoomIn } from "lucide-react";

import { Icon } from "@/components/ui/icon";

export function GlobePlaceholder() {
  return (
    <section className="globe-stage" aria-labelledby="globe-stage-title">
      <div className="stage-heading">
        <div className="stage-heading__identity">
          <p className="eyebrow">Orbital field / 00.00° N</p>
          <h1 id="globe-stage-title">World workspace</h1>
        </div>
        <div className="stage-status">
          <span aria-hidden="true" className="status-dot" />
          <span className="stage-status__label">Shell online</span>
        </div>
      </div>

      <div className="globe-viewport">
        <div
          className="globe-visual"
          role="img"
          aria-label="Globe engine placeholder. Interactive Earth rendering is scheduled for Sprint 2."
        >
          <span className="globe-visual__grid" aria-hidden="true" />
          <span
            className="globe-visual__land globe-visual__land--one"
            aria-hidden="true"
          />
          <span
            className="globe-visual__land globe-visual__land--two"
            aria-hidden="true"
          />
          <span
            className="globe-visual__land globe-visual__land--three"
            aria-hidden="true"
          />
          <span className="globe-visual__terminator" aria-hidden="true" />
          <span className="globe-visual__orbit" aria-hidden="true" />
          <span className="globe-visual__node" aria-hidden="true" />
        </div>

        <div className="stage-readout stage-readout--left" aria-hidden="true">
          <span>LAT</span>
          <strong>00.000</strong>
          <span>LON</span>
          <strong>00.000</strong>
        </div>

        <div className="stage-readout stage-readout--right" aria-hidden="true">
          <span>ALT</span>
          <strong>12,742 KM</strong>
          <span>STATE</span>
          <strong>STANDBY</strong>
        </div>
      </div>

      <div
        className="globe-controls"
        role="group"
        aria-label="Globe controls unavailable"
      >
        <button type="button" disabled aria-label="Rotate globe">
          <Icon icon={Orbit} />
        </button>
        <button type="button" disabled aria-label="Select country">
          <Icon icon={MousePointer2} />
        </button>
        <button type="button" disabled aria-label="Zoom globe">
          <Icon icon={ZoomIn} />
        </button>
        <button type="button" disabled aria-label="Reset globe view">
          <Icon icon={Crosshair} />
        </button>
        <span>Engine connects in Sprint 2</span>
      </div>
    </section>
  );
}
