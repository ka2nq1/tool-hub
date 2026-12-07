import { AdditiveBlending, Color, DoubleSide, Mesh, MeshBasicMaterial, Object3D, RingGeometry } from "three";

/**
 * __NAME__ — replace this example with the tool.
 *
 * The shape every runtime tool keeps, because it is what playables and Claude Code expect:
 * one `object3d` the game adds where it wants, one `update(dt)` from the game's loop, `dispose()`,
 * and plain options (no globals, no asset paths, no game classes). Imports `three` and nothing else.
 */

export interface __PASCAL__Options {
    color?: string;
    radius?: number;
    /** Pulses per second. */
    speed?: number;
}

export interface __PASCAL__ {
    readonly object3d: Object3D;
    readonly options: Required<__PASCAL__Options>;
    update(dt: number): void;
    dispose(): void;
}

export function create__PASCAL__(options: __PASCAL__Options = {}): __PASCAL__ {
    const opts: Required<__PASCAL__Options> = { color: "#4fd1ff", radius: 1, speed: 0.8, ...options };
    const material = new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    const mesh = new Mesh(new RingGeometry(0.85, 1, 64), material);
    mesh.rotation.x = -Math.PI / 2;
    let phase = 0;

    return {
        object3d: mesh,
        options: opts,
        update(dt) {
            phase = (phase + dt * opts.speed) % 1;
            mesh.scale.setScalar(opts.radius * (0.2 + phase));
            material.color.set(new Color(opts.color));
            material.opacity = 1 - phase;
        },
        dispose() {
            mesh.geometry.dispose();
            material.dispose();
        },
    };
}
