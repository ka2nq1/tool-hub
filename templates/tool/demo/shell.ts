/**
 * ToolHub demo shell — do not edit; `toolhub create` copies it and a newer ToolHub may replace it.
 *
 * Owns everything a demo is not about: renderer, scene with light and a floor, camera with orbit
 * controls, resize, the loop, a lil-gui panel, and the hooks `toolhub preview` and the catalog use
 * (`window.__toolhubDemo`). The demo itself only writes `setup`.
 */

import GUI from "lil-gui";
import {
    AmbientLight, Clock, Color, DirectionalLight, GridHelper, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export interface DemoContext {
    scene: Scene;
    camera: PerspectiveCamera;
    renderer: WebGLRenderer;
    controls: OrbitControls;
    gui: GUI;
}

export interface DemoInstance {
    update?(dt: number): void;
    dispose?(): void;
}

export interface DemoDefinition {
    title: string;
    /** Where the camera starts and what it looks at. */
    camera?: { position?: [number, number, number]; target?: [number, number, number]; fov?: number };
    background?: string;
    /** false hides the floor grid. */
    floor?: boolean;
    setup(ctx: DemoContext): DemoInstance | void;
}

export function defineDemo(def: DemoDefinition): void {
    const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    document.body.appendChild(renderer.domElement);

    const scene = new Scene();
    scene.background = new Color(def.background ?? "#0d0f14");
    scene.add(new AmbientLight(0xffffff, 0.6));
    const sun = new DirectionalLight(0xffffff, 1.6);
    sun.position.set(4, 8, 3);
    scene.add(sun);
    if (def.floor !== false) scene.add(new GridHelper(20, 20, 0x2a3140, 0x1a1f29));

    const camera = new PerspectiveCamera(def.camera?.fov ?? 50, 1, 0.05, 500);
    camera.position.set(...(def.camera?.position ?? [3, 2.5, 4]));
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...(def.camera?.target ?? [0, 0, 0]));
    controls.enableDamping = true;
    controls.update();

    // ?embed=1 is how the catalog shows the demo in a card-sized frame: no panel.
    const embed = new URLSearchParams(location.search).has("embed");
    const gui = new GUI({ title: def.title });
    if (embed) gui.hide();
    document.title = def.title;

    const instance = def.setup({ scene, camera, renderer, controls, gui }) ?? {};

    const resize = () => {
        renderer.setSize(innerWidth, innerHeight);
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
    };
    addEventListener("resize", resize);
    resize();

    const clock = new Clock();
    let frames = 0;
    renderer.setAnimationLoop(() => {
        const dt = Math.min(clock.getDelta(), 0.1);
        controls.update();
        instance.update?.(dt);
        renderer.render(scene, camera);
        frames++;
    });

    (window as unknown as { __toolhubDemo: unknown }).__toolhubDemo = {
        title: def.title,
        get frames() { return frames; },
        dispose() {
            renderer.setAnimationLoop(null);
            instance.dispose?.();
            gui.destroy();
            renderer.dispose();
        },
    };
}
