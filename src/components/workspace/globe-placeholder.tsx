import {
  CircleUserRound,
  Crosshair,
  MousePointer2,
  Orbit,
  ZoomIn,
} from "lucide-react";

import { Icon } from "@/components/ui/icon";

interface GlobePlaceholderProps {
  onAccountOpen: () => void;
}

export function GlobePlaceholder({ onAccountOpen }: GlobePlaceholderProps) {
  return (
    <section className="globe-stage" aria-labelledby="globe-stage-title">
      <div className="stage-heading">
        <div className="stage-heading__identity">
          <p className="eyebrow">Orbital field / 00.00° N</p>
          <h1 id="globe-stage-title">World workspace</h1>
        </div>
        <div className="stage-heading__actions">
          <div className="stage-status">
            <span aria-hidden="true" className="status-dot" />
            <span className="stage-status__label">Shell online</span>
          </div>
          <button
            type="button"
            className="stage-account-action"
            aria-label="Account"
            onClick={onAccountOpen}
          >
            <Icon icon={CircleUserRound} size={20} />
          </button>
        </div>
      </div>

      <div className="globe-viewport">
        <div
          className="globe-visual"
          role="img"
          aria-label="Stylized globe preview centered on Africa and Europe"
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
        aria-label="Globe preview controls"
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
        <span>World view</span>
      </div>
    </section>
  );
}
