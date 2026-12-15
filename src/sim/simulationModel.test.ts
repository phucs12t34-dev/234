import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSEMBLY_STEPS,
  CAMERA_PRESETS,
  DEVICE_COMPONENTS,
  U_MINH_SITE_PROFILE,
  calculateFourierHeatFlux,
  classifyAlertLevel,
  computeTelemetry,
  getModuleExplosionFactor,
} from './simulationModel';

test('Fourier heat flux distinguishes downward solar heating from upward peat fire', () => {
  const solarFlux = calculateFourierHeatFlux(41.2, 29.4);
  assert.ok(solarFlux < 0, `Expected negative downward flux for sun, got ${solarFlux}`);

  const peatFireFlux = calculateFourierHeatFlux(36.8, 78.4);
  assert.ok(peatFireFlux > 0, `Expected positive upward flux for peat fire, got ${peatFireFlux}`);
});

test('Scenario telemetry produces accurate alert tiers and physical signatures', () => {
  const normal = computeTelemetry('normal', 0);
  assert.equal(normal.alertLevel, 'safe');
  assert.equal(normal.heatDirection, 'downward');
  assert.ok(normal.coCo2Ratio < 0.1);

  const peat = computeTelemetry('peat_fire', 0);
  assert.equal(peat.alertLevel, 'smouldering');
  assert.equal(peat.heatDirection, 'upward');
  assert.ok(peat.coCo2Ratio > 0.3);
  assert.ok(peat.t2MidPeatC > peat.t1SurfaceC);

  const major = computeTelemetry('major_fire', 0);
  assert.equal(major.alertLevel, 'breakout');
  assert.ok(major.typeKCoreC !== null && major.typeKCoreC > 800);
  assert.ok(major.coCo2Ratio > 0.6);

  const flood = computeTelemetry('flood', 0);
  assert.equal(flood.alertLevel, 'flood_protected');
  assert.ok(flood.waterTableCm > 0);
});

test('Alert classifier handles watch threshold cleanly', () => {
  const level = classifyAlertLevel({
    scenarioId: 'normal',
    t1SurfaceC: 32,
    t2MidPeatC: 41,
    fourierFluxWm2: 4.2,
    coCo2Ratio: 0.12,
    waterTableCm: -45,
  });
  assert.equal(level, 'watch');
});

test('Module explosion factor combines global slider, individual detach, and assembly step', () => {
  assert.equal(getModuleExplosionFactor('lid_solar', 0, {}, 6), 0);
  assert.equal(getModuleExplosionFactor('lid_solar', 0.45, {}, 6), 0.45);
  assert.equal(getModuleExplosionFactor('lid_solar', 0, { lid_solar: true }, 6), 1);
  assert.equal(getModuleExplosionFactor('lid_solar', 0, {}, 5), 1);
  assert.equal(getModuleExplosionFactor('lower_probe', 0, {}, 1), 0);
});

test('Component catalog, camera presets, and U Minh Ha site profile match spec', () => {
  const categories = new Set(DEVICE_COMPONENTS.map((c) => c.category));
  assert.deepEqual([...categories].sort(), ['control', 'mechanics', 'sensors']);
  assert.equal(ASSEMBLY_STEPS.length, 6);
  assert.equal(U_MINH_SITE_PROFILE.criticalWtdCm, -40);
  assert.equal(U_MINH_SITE_PROFILE.criticalGmcPct, 110);
  assert.ok(CAMERA_PRESETS.sensors_gas);
});
