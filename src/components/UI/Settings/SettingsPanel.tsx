import { RenderDistanceSlider } from "./RenderDistanceSlider";
import { useSettings } from "../../../hooks/useSettings";
import {
  DEFAULT_RENDER_DISTANCE,
  settingsStore,
} from "../../../store/settingsStore";

interface SettingsPanelProps {
  onBack: () => void;
}

export function SettingsPanel({ onBack }: SettingsPanelProps) {
  const { renderDistance } = useSettings();
  const isDefault = renderDistance === DEFAULT_RENDER_DISTANCE;

  return (
    <div className="menu-content">
      <h2 className="title" style={{ marginBottom: "20px" }}>
        НАСТРОЙКИ
      </h2>

      <div className="auth-form" style={{ minWidth: "280px", gap: "16px" }}>
        <RenderDistanceSlider
          value={renderDistance}
          onChange={(val) => settingsStore.setRenderDistance(val)}
        />

        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          <button
            type="button"
            className="mc-button secondary"
            disabled={isDefault}
            onClick={() => settingsStore.resetRenderDistance()}
          >
            По умолчанию ({DEFAULT_RENDER_DISTANCE})
          </button>
          <button
            type="button"
            className="mc-button secondary"
            onClick={onBack}
          >
            Назад
          </button>
        </div>
      </div>
    </div>
  );
}
