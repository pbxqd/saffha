import { Viewer } from "@photo-sphere-viewer/core";
import { VirtualTourPlugin } from "@photo-sphere-viewer/virtual-tour-plugin";

import "@photo-sphere-viewer/core/index.css";
import "@photo-sphere-viewer/virtual-tour-plugin/index.css";

const imageBase = "/images/beit-nhar-7/test";

const viewer = new Viewer({
  container: document.querySelector("#viewer"),

  navbar: ["zoom", "move", "fullscreen"],

  plugins: [
    VirtualTourPlugin.withConfig({
      positionMode: "manual",
      renderMode: "2d",
      startNodeId: "scene-1",

      nodes: [
        {
          id: "scene-1",
          name: "المشهد الأول",
          panorama: `${imageBase}/scene-1.jpg`,
          links: [
            {
              nodeId: "scene-2",
              position: { yaw: "300deg", pitch: "-5deg" },
            },
          ],
        },
        {
          id: "scene-2",
          name: "المشهد الثاني",
          panorama: `${imageBase}/scene-2.jpg`,
          links: [
            {
              nodeId: "scene-1",
              position: { yaw: "180.78deg", pitch: "-21.82deg" },
            },
          ],
        },
      ],
    }),
  ],
});




viewer.addEventListener("dblclick", async ({ data }) => {
  const yaw = `${(data.yaw * 180 / Math.PI).toFixed(2)}deg`;
  const pitch = `${(data.pitch * 180 / Math.PI).toFixed(2)}deg`;

  const position = `position: { yaw: "${yaw}", pitch: "${pitch}" },`;

  try {
    await navigator.clipboard.writeText(position);
    alert(`تم نسخ موقع السهم:\n\n${position}`);
  } catch {
    prompt("انسخ موقع السهم:", position);
  }
});