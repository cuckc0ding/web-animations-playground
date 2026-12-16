import * as THREE from 'three';

/**
 * First model for the 360-degree viewer: a mannequin-style female figure
 * built procedurally from front / side / back silhouette proportions.
 *
 * The front silhouette sets the widths (shoulders, bust, waist, hips),
 * the side silhouette sets the depths, and the back view confirms the
 * shoulder and hip lines. Overall height is about 1.71 m, feet on y = 0,
 * facing +Z. The torso is a loft through elliptical cross-sections;
 * arms and legs are lofts along tapered paths.
 */

const SKIN = new THREE.MeshPhysicalMaterial({
  color: 0xe3c3ae,
  roughness: 0.52,
  metalness: 0.0,
  clearcoat: 0.18,
  clearcoatRoughness: 0.6,
});

const HAIR = new THREE.MeshStandardMaterial({
  color: 0x3a2a24,
  roughness: 0.72,
  metalness: 0.05,
});

const lerp = (a, b, t) => a + (b - a) * t;

/** Interpolate a station list (sorted by `at`) at position `at`. */
function sampleStations(stations, at) {
  if (at <= stations[0].at) return { ...stations[0] };
  const last = stations[stations.length - 1];
  if (at >= last.at) return { ...last };
  let i = 0;
  while (stations[i + 1].at < at) i += 1;
  const a = stations[i];
  const b = stations[i + 1];
  const p0 = stations[i - 1] ?? a;
  const p3 = stations[i + 2] ?? b;
  const t = (at - a.at) / (b.at - a.at);
  const t2 = t * t;
  const t3 = t2 * t;
  const out = { at };
  for (const key of Object.keys(a)) {
    if (key === 'at') continue;
    // Catmull-Rom spline through the stations: smooth profile derivatives,
    // so the loft shows no contour banding at station heights.
    out[key] = 0.5 * (
      2 * a[key]
      + (-p0[key] + b[key]) * t
      + (2 * p0[key] - 5 * a[key] + 4 * b[key] - p3[key]) * t2
      + (-p0[key] + 3 * a[key] - 3 * b[key] + p3[key]) * t3
    );
    if (key === 'rx' || key === 'rz') out[key] = Math.max(0.004, out[key]);
  }
  return out;
}

/**
 * Loft elliptical rings stacked along Y.
 * stations: [{ at: y, rx, rz, z }] — half-width, half-depth, centre offset.
 */
function loftY(stations, rings = 90, segments = 56) {
  const positions = [];
  const indices = [];
  const y0 = stations[0].at;
  const y1 = stations[stations.length - 1].at;

  for (let r = 0; r <= rings; r += 1) {
    const y = lerp(y0, y1, r / rings);
    const s = sampleStations(stations, y);
    for (let i = 0; i <= segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2;
      positions.push(Math.cos(angle) * s.rx, y, s.z + Math.sin(angle) * s.rz);
    }
  }
  for (let r = 0; r < rings; r += 1) {
    for (let i = 0; i < segments; i += 1) {
      const a = r * (segments + 1) + i;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // Cap both ends with a centre fan.
  const bottomCentre = positions.length / 3;
  const bs = sampleStations(stations, y0);
  positions.push(0, y0, bs.z);
  const topCentre = positions.length / 3;
  const ts = sampleStations(stations, y1);
  positions.push(0, y1, ts.z);
  const topRing = rings * (segments + 1);
  for (let i = 0; i < segments; i += 1) {
    indices.push(bottomCentre, i + 1, i);
    indices.push(topCentre, topRing + i, topRing + i + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Loft a tapered tube along a path (arms, legs).
 * stations: [{ at: 0..1, x, y, z, rx, rz }] — centre and elliptical radii.
 */
function loftPath(stations, rings = 64, segments = 36) {
  const positions = [];
  const indices = [];

  for (let r = 0; r <= rings; r += 1) {
    const t = r / rings;
    const s = sampleStations(stations, t);
    const ahead = sampleStations(stations, Math.min(1, t + 0.01));
    const behind = sampleStations(stations, Math.max(0, t - 0.01));
    const tangent = new THREE.Vector3(
      ahead.x - behind.x, ahead.y - behind.y, ahead.z - behind.z,
    ).normalize();
    // Path runs mostly vertically, so world X is a stable ring reference.
    const side = new THREE.Vector3(1, 0, 0)
      .addScaledVector(tangent, -tangent.x)
      .normalize();
    const depth = new THREE.Vector3().crossVectors(tangent, side).normalize();
    const centre = new THREE.Vector3(s.x, s.y, s.z);

    for (let i = 0; i <= segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2;
      const point = centre.clone()
        .addScaledVector(side, Math.cos(angle) * s.rx)
        .addScaledVector(depth, Math.sin(angle) * s.rz);
      positions.push(point.x, point.y, point.z);
    }
  }
  for (let r = 0; r < rings; r += 1) {
    for (let i = 0; i < segments; i += 1) {
      const a = r * (segments + 1) + i;
      const b = a + segments + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const startCentre = positions.length / 3;
  const first = stations[0];
  positions.push(first.x, first.y, first.z);
  const endCentre = positions.length / 3;
  const lastStation = stations[stations.length - 1];
  positions.push(lastStation.x, lastStation.y, lastStation.z);
  const topRing = rings * (segments + 1);
  for (let i = 0; i < segments; i += 1) {
    indices.push(startCentre, i, i + 1);
    indices.push(endCentre, topRing + i + 1, topRing + i);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function ellipsoid(material, radii, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
  mesh.scale.set(...radii);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  return mesh;
}

function buildTorso() {
  // Widths from the front silhouette, depths from the side silhouette,
  // scaled to a 1.70 m figure (silhouette height 585 px ≈ 1.70 m).
  const stations = [
    { at: 0.70, rx: 0.058, rz: 0.050, z: -0.004 }, // pelvis underside
    { at: 0.76, rx: 0.104, rz: 0.074, z: -0.004 },
    { at: 0.80, rx: 0.126, rz: 0.086, z: -0.002 },
    { at: 0.87, rx: 0.147, rz: 0.097, z: 0.000 }, // lower hips
    { at: 0.94, rx: 0.151, rz: 0.100, z: 0.002 }, // hips, widest point
    { at: 1.01, rx: 0.130, rz: 0.089, z: 0.004 },
    { at: 1.08, rx: 0.108, rz: 0.078, z: 0.006 }, // waist
    { at: 1.15, rx: 0.110, rz: 0.080, z: 0.008 }, // underbust
    { at: 1.22, rx: 0.120, rz: 0.088, z: 0.012 },
    { at: 1.27, rx: 0.124, rz: 0.090, z: 0.014 }, // bust line
    { at: 1.34, rx: 0.128, rz: 0.084, z: 0.008 }, // chest
    { at: 1.41, rx: 0.133, rz: 0.077, z: 0.002 }, // shoulders
    { at: 1.46, rx: 0.108, rz: 0.067, z: 0.000 }, // shoulder slope
    { at: 1.50, rx: 0.058, rz: 0.052, z: 0.002 }, // neck base
  ];
  const group = new THREE.Group();
  group.add(new THREE.Mesh(loftY(stations), SKIN));

  for (const sign of [-1, 1]) {
    // Breasts, buttocks and deltoids soften the loft into the silhouette.
    group.add(ellipsoid(SKIN, [0.052, 0.060, 0.044], [sign * 0.060, 1.234, 0.060]));
    group.add(ellipsoid(SKIN, [0.074, 0.082, 0.058], [sign * 0.068, 0.905, -0.058]));
    group.add(ellipsoid(SKIN, [0.054, 0.068, 0.057], [sign * 0.143, 1.402, 0.000]));
  }
  return group;
}

function buildHead() {
  const group = new THREE.Group();

  // Neck and head.
  group.add(new THREE.Mesh(loftY([
    { at: 1.44, rx: 0.042, rz: 0.043, z: 0.004 },
    { at: 1.52, rx: 0.036, rz: 0.038, z: 0.006 },
    { at: 1.54, rx: 0.040, rz: 0.042, z: 0.008 },
  ], 24, 36), SKIN));
  group.add(ellipsoid(SKIN, [0.080, 0.100, 0.089], [0, 1.588, 0.006])); // cranium / face
  group.add(ellipsoid(SKIN, [0.056, 0.058, 0.060], [0, 1.528, 0.020])); // jaw / chin
  group.add(ellipsoid(SKIN, [0.013, 0.022, 0.020], [0, 1.572, 0.092])); // nose
  for (const sign of [-1, 1]) {
    group.add(ellipsoid(SKIN, [0.010, 0.020, 0.016], [sign * 0.080, 1.582, 0.002])); // ears
  }

  // Bob haircut from the reference: crown mass set back from the face,
  // side panels falling to jaw level, and a back panel.
  group.add(ellipsoid(HAIR, [0.092, 0.104, 0.100], [0, 1.610, -0.026]));
  group.add(ellipsoid(HAIR, [0.090, 0.100, 0.055], [0, 1.558, -0.058]));
  for (const sign of [-1, 1]) {
    group.add(ellipsoid(HAIR, [0.020, 0.090, 0.066], [sign * 0.083, 1.564, -0.012]));
  }
  return group;
}

function buildArm(sign) {
  const group = new THREE.Group();
  const stations = [
    { at: 0.00, x: sign * 0.158, y: 1.425, z: 0.000, rx: 0.050, rz: 0.052 },
    { at: 0.22, x: sign * 0.183, y: 1.300, z: 0.002, rx: 0.044, rz: 0.046 },
    { at: 0.45, x: sign * 0.196, y: 1.140, z: 0.006, rx: 0.035, rz: 0.037 }, // elbow
    { at: 0.68, x: sign * 0.202, y: 1.010, z: 0.010, rx: 0.037, rz: 0.038 }, // forearm
    { at: 0.88, x: sign * 0.206, y: 0.905, z: 0.014, rx: 0.028, rz: 0.029 },
    { at: 1.00, x: sign * 0.207, y: 0.855, z: 0.016, rx: 0.024, rz: 0.025 }, // wrist
  ];
  group.add(new THREE.Mesh(loftPath(stations), SKIN));

  // Hand: flattened palm/fingers mass plus a thumb, as in the silhouette.
  group.add(ellipsoid(SKIN, [0.029, 0.076, 0.014], [sign * 0.208, 0.786, 0.018]));
  group.add(ellipsoid(
    SKIN, [0.011, 0.038, 0.012], [sign * 0.184, 0.812, 0.030], [0.3, 0, sign * 0.5],
  ));
  return group;
}

function buildLeg(sign) {
  const group = new THREE.Group();
  const stations = [
    { at: 0.00, x: sign * 0.082, y: 0.930, z: 0.000, rx: 0.080, rz: 0.086 }, // hip / thigh top
    { at: 0.18, x: sign * 0.081, y: 0.780, z: 0.004, rx: 0.070, rz: 0.076 },
    { at: 0.36, x: sign * 0.079, y: 0.630, z: 0.008, rx: 0.058, rz: 0.062 },
    { at: 0.50, x: sign * 0.077, y: 0.505, z: 0.010, rx: 0.049, rz: 0.052 }, // knee
    { at: 0.63, x: sign * 0.075, y: 0.385, z: -0.006, rx: 0.054, rz: 0.056 }, // calf
    { at: 0.80, x: sign * 0.073, y: 0.240, z: -0.008, rx: 0.040, rz: 0.042 },
    { at: 0.93, x: sign * 0.072, y: 0.130, z: -0.006, rx: 0.030, rz: 0.032 },
    { at: 1.00, x: sign * 0.072, y: 0.075, z: -0.004, rx: 0.027, rz: 0.029 }, // ankle
  ];
  group.add(new THREE.Mesh(loftPath(stations), SKIN));

  // Foot pointing forward (+Z), heel under the ankle.
  group.add(ellipsoid(SKIN, [0.038, 0.026, 0.106], [sign * 0.072, 0.027, 0.046]));
  group.add(ellipsoid(SKIN, [0.038, 0.034, 0.045], [sign * 0.072, 0.045, -0.018]));
  return group;
}

export function buildFemaleFigure() {
  const figure = new THREE.Group();
  figure.name = 'female-figure';
  figure.add(buildTorso());
  figure.add(buildHead());
  for (const sign of [-1, 1]) {
    figure.add(buildArm(sign));
    figure.add(buildLeg(sign));
  }
  return figure;
}
