import { Environment } from "../types";

interface Props {
  environments: Environment[];
  activeId: string | null;
  onClose: () => void;
  onChange: (environments: Environment[]) => void;
  onAddEnvironment: () => void;
  onDeleteEnvironment: (id: string) => void;
  onSelectActive: (id: string) => void;
}

export default function EnvironmentModal({
  environments,
  activeId,
  onClose,
  onChange,
  onAddEnvironment,
  onDeleteEnvironment,
  onSelectActive,
}: Props) {
  const active = environments.find((e) => e.id === activeId) ?? environments[0];

  function updateActiveEnv(patch: Partial<Environment>) {
    if (!active) return;
    onChange(environments.map((e) => (e.id === active.id ? { ...e, ...patch } : e)));
  }

  function updateVariable(varId: string, patch: Partial<Environment["variables"][number]>) {
    if (!active) return;
    updateActiveEnv({
      variables: active.variables.map((v) => (v.id === varId ? { ...v, ...patch } : v)),
    });
  }

  function addVariable() {
    if (!active) return;
    updateActiveEnv({
      variables: [
        ...active.variables,
        { id: crypto.randomUUID(), key: "", value: "", enabled: true },
      ],
    });
  }

  function removeVariable(varId: string) {
    if (!active) return;
    updateActiveEnv({ variables: active.variables.filter((v) => v.id !== varId) });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card env-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">Environments</div>

        <div className="env-tabs">
          {environments.map((e) => (
            <div
              key={e.id}
              className={`env-tab ${e.id === active?.id ? "active" : ""}`}
              onClick={() => onSelectActive(e.id)}
            >
              <span>{e.name}</span>
            </div>
          ))}
          <button className="icon-btn" onClick={onAddEnvironment} title="New environment">
            +
          </button>
        </div>

        {!active && (
          <div className="auth-empty">No environments yet — click + to create one.</div>
        )}

        {active && (
          <>
            <input
              className="env-name-input"
              value={active.name}
              onChange={(e) => updateActiveEnv({ name: e.target.value })}
              placeholder="Environment name"
            />

            <div className="env-var-hint">
              Reference these anywhere as <code>{"{{key}}"}</code> — in the URL, headers, body,
              or Auth tab.
            </div>

            <div className="env-var-list">
              {active.variables.map((v) => (
                <div className="header-row" key={v.id}>
                  <input
                    type="checkbox"
                    checked={v.enabled}
                    onChange={(e) => updateVariable(v.id, { enabled: e.target.checked })}
                  />
                  <input
                    className="header-key"
                    placeholder="key (e.g. baseUrl)"
                    value={v.key}
                    onChange={(e) => updateVariable(v.id, { key: e.target.value })}
                  />
                  <input
                    className="header-value"
                    placeholder="value"
                    value={v.value}
                    onChange={(e) => updateVariable(v.id, { value: e.target.value })}
                  />
                  <button className="icon-btn delete" onClick={() => removeVariable(v.id)}>
                    ×
                  </button>
                </div>
              ))}
              <button className="add-header-btn" onClick={addVariable}>
                + Add variable
              </button>
            </div>
          </>
        )}

        <div className="modal-actions">
          {environments.length > 1 && active && (
            <button
              className="modal-btn-secondary env-delete-btn"
              onClick={() => onDeleteEnvironment(active.id)}
            >
              Delete this environment
            </button>
          )}
          <button className="modal-btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
