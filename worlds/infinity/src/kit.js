// Building blocks: collect parts, color them, make them glow and merge them into one mesh.
import * as THREE from 'three';
import { RUNNER } from './palette/runner.js';

/** Transform matrix from position, rotation and scale. */
export const at = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
  );
export class Kit {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.emit = [];
  }
  add(geometry, color, matrix, emit = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    const { position: p, normal: n, color: c } = g.attributes,
      t = new THREE.Color(color ?? RUNNER.kit.untinted);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (c && !color) this.col.push(c.getX(i), c.getY(i), c.getZ(i));
      else this.col.push(t.r, t.g, t.b);
      this.emit.push(emit);
    }
    return this;
  }
  box(w, h, d, color, m, emit) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, m, emit);
  }
  cyl(top, bottom, h, color, m, emit, sides = 12) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, m, emit);
  }
  /** Rod between two points. */
  rod(a, b, r, color, r2 = r) {
    const p = new THREE.Vector3(...a),
      q = new THREE.Vector3(...b),
      d = q.clone().sub(p),
      l = d.length();
    return this.add(
      new THREE.CylinderGeometry(r2, r, l, 6),
      color,
      new THREE.Matrix4().compose(
        p.add(q).multiplyScalar(0.5),
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
        new THREE.Vector3(1, 1, 1),
      ),
    );
  }
  tris(pos, color, m) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return this.add(g, color, m);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('emit', new THREE.Float32BufferAttribute(this.emit, 1));
    return g;
  }
  mesh(material, shadow = true) {
    const m = new THREE.Mesh(this.build(), material);
    m.castShadow = m.receiveShadow = shadow;
    return m;
  }
}
