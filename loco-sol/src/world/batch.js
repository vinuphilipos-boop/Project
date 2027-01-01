import * as THREE from "three";

/** Draws every moving box in the game (limbs, guns, sparks) in a single draw call. */
export class BoxBatch {
  constructor(scene, max, material, shadows = false, shape = new THREE.BoxGeometry(1, 1, 1)) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(shape, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadows;
    this.n = 0;
    scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  add(matrix, color) {
    if (this.n >= this.max) return;
    matrix.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    color.toArray(this.mesh.instanceColor.array, this.n * 3);
    this.n++;
  }
  end() {
    this.mesh.count = this.n;
    for (const [a, size] of [[this.mesh.instanceMatrix, 16], [this.mesh.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * size); a.needsUpdate = true; } // send only what's used
  }
}
