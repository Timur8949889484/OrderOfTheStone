import { useRef } from "react";
import {
  DEFAULT_RENDER_DISTANCE,
  MAX_RENDER_DISTANCE,
  MIN_RENDER_DISTANCE,
} from "../../../store/settingsStore";
import "./RenderDistanceSlider.scss";

interface RenderDistanceSliderProps {
  value: number;
  onChange: (nextValue: number) => void;
}

function formatChunksLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} чанк`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} чанка`;
  }
  return `${count} чанков`;
}

export function RenderDistanceSlider({
  value,
  onChange,
}: RenderDistanceSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  const totalSteps = MAX_RENDER_DISTANCE - MIN_RENDER_DISTANCE;
  const ratio = totalSteps > 0 ? (value - MIN_RENDER_DISTANCE) / totalSteps : 0;

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const raw = (rect.bottom - clientY) / Math.max(1, rect.height);
    const clamped = Math.max(0, Math.min(1, raw));
    const stepped = Math.round(MIN_RENDER_DISTANCE + clamped * totalSteps);
    onChange(stepped);
  };

  const steps = Array.from(
    { length: totalSteps + 1 },
    (_, i) => MIN_RENDER_DISTANCE + i,
  );

  return (
    <div className="rd-slider-container">
      <div className="rd-slider-caption">
        Дальность прорисовки:{" "}
        <span className="rd-slider-value">{formatChunksLabel(value)}</span>
      </div>

      <div className="rd-slider-body">
        <div className="rd-scale-labels">
          <span>{MAX_RENDER_DISTANCE}</span>
          <span className="rd-default-hint">
            База: {DEFAULT_RENDER_DISTANCE}
          </span>
          <span>{MIN_RENDER_DISTANCE}</span>
        </div>

        <div
          className="rd-track-hitbox"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            isDraggingRef.current = true;
            updateFromClientY(e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isDraggingRef.current) return;
            updateFromClientY(e.clientY);
          }}
          onPointerUp={(e) => {
            isDraggingRef.current = false;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          onPointerCancel={(e) => {
            isDraggingRef.current = false;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
        >
          <div className="rd-track" ref={trackRef}>
            <div
              className="rd-track-fill"
              style={{ height: `${ratio * 100}%` }}
            />

            {steps.map((step) => {
              const stepRatio =
                totalSteps > 0 ? (step - MIN_RENDER_DISTANCE) / totalSteps : 0;
              const isDefault = step === DEFAULT_RENDER_DISTANCE;
              const isActive = step <= value;

              return (
                <div
                  key={step}
                  className={`rd-tick ${isDefault ? "is-default" : ""} ${
                    isActive ? "is-active" : ""
                  }`}
                  style={{ bottom: `${stepRatio * 100}%` }}
                />
              );
            })}

            <div className="rd-thumb" style={{ bottom: `${ratio * 100}%` }}>
              {value}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
