import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("isolated GPU-ID candidate render and readback benchmark", async ({
  page,
}) => {
  // Test-only asset routes: this prototype is never shipped to the app bundle.
  await page.route("**/__picking-evaluation__/**", async (route) => {
    const file = new URL(route.request().url()).pathname.split("/").at(-1);
    if (file === "index.html")
      await route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Picking benchmark</title>",
      });
    else if (file === "three.module.js" || file === "three.core.js")
      await route.fulfill({
        contentType: "text/javascript",
        body: readFileSync(`node_modules/three/build/${file}`),
      });
    else await route.abort();
  });
  await page.goto("/__picking-evaluation__/index.html");
  const result = await page.evaluate(async () => {
    const path = "/__picking-evaluation__/three.module.js";
    const THREE = (await import(
      /* webpackIgnore: true */ path
    )) as typeof import("three");
    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setSize(64, 64);
    const target = new THREE.WebGLRenderTarget(64, 64, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    const texture = await new THREE.TextureLoader().loadAsync(
      "/assets/geo/country-id-map.png",
    );
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.NoColorSpace;
    const geometry = new THREE.SphereGeometry(2, 64, 32);
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture } },
      vertexShader:
        "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader:
        "uniform sampler2D map;varying vec2 vUv;void main(){gl_FragColor=texture2D(map,vUv);}",
    });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geometry, material));
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    const pixel = new Uint8Array(4),
      samples: number[] = [],
      encodedIds = new Set<number>();
    const gl = renderer.getContext();
    const gpu = gl.getParameter(gl.RENDERER) as string;
    for (let i = 0; i < 120; i++) {
      const lat = ((((i * 47.137) % 160) - 80) * Math.PI) / 180,
        lon = (((i * 137.508) % 360) * Math.PI) / 180;
      camera.position.set(
        6 * Math.cos(lat) * Math.cos(lon),
        6 * Math.sin(lat),
        -6 * Math.cos(lat) * Math.sin(lon),
      );
      camera.lookAt(0, 0, 0);
      const start = performance.now();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 32, 32, 1, 1, pixel);
      if (i >= 20) samples.push(performance.now() - start);
      encodedIds.add(pixel[0] * 65536 + pixel[1] * 256 + pixel[2]);
    }
    samples.sort((a, b) => a - b);
    renderer.setRenderTarget(null);
    target.dispose();
    geometry.dispose();
    material.dispose();
    texture.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    return {
      gpu,
      target:
        "64x64 RGBA, nearest-filtered ID texture, synchronous one-pixel readback",
      samples: samples.length,
      p50Ms: samples[50],
      p95Ms: samples[95],
      maxMs: samples.at(-1),
      distinctIds: encodedIds.size,
    };
  });
  await test
    .info()
    .attach("gpu-picking-benchmark.json", {
      body: JSON.stringify(result, null, 2),
      contentType: "application/json",
    });
  console.info(JSON.stringify(result));
  expect(result.distinctIds).toBeGreaterThan(1);
  expect(result.samples).toBe(100);
});
