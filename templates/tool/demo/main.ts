import { create__PASCAL__ } from "../files/src/tools/__ID__";
import { defineDemo } from "./shell";

/**
 * The demo: the tool as a playable would use it, plus the knobs worth showing.
 * Import the tool from `files/` (the same files a playable gets), never a copy.
 */
defineDemo({
    title: "__NAME__",
    setup({ scene, gui }) {
        const tool = create__PASCAL__();
        scene.add(tool.object3d);

        gui.addColor(tool.options, "color");
        gui.add(tool.options, "radius", 0.2, 4, 0.01);
        gui.add(tool.options, "speed", 0.1, 4, 0.01);

        return {
            update: (dt) => tool.update(dt),
            dispose: () => tool.dispose(),
        };
    },
});
