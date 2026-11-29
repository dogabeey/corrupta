// Scenario weights, not measured voter beliefs. Each profile totals 100.
// YSP's plural electorate retains a socialist component alongside autonomism.
export const ELECTORAL_IDEOLOGY_PROFILES = Object.freeze(
  Object.fromEntries(Object.entries({
    AKP: { Conservationism: 100 },
    CHP: { Republicanism: 100 },
    MHP: { Nationalism: 100 },
    IYI: { Nationalism: 100 },
    YSP: { Autonomism: 80, Socialism: 20 },
    YRP: { Religionism: 100 },
    ZAFER: { Nationalism: 100 },
    TIP: { Socialism: 100 },
    OTHER: { Centrism: 100 },
  }).map(([party, weights]) => [party, Object.freeze(weights)])),
);
