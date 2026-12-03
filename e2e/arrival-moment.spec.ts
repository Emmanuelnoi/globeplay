import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFile } from "node:fs/promises";

type ArrivalEvidence = {
  id: string;
  text: string;
  taskPresent: boolean;
  hidden: string | null;
  duration: string;
  stops: string | undefined;
  models: string | undefined;
};
async function observe(page: Page) {
  await page.addInitScript(() => {
    const target = window as Window & { arrivalEvidence: unknown[] };
    target.arrivalEvidence = [];
    const seen = new Set<string>();
    new MutationObserver(() => {
      const cue = document.querySelector<HTMLElement>(".expedition-arrival");
      const id = cue?.dataset.arrivalId;
      if (!cue || !id || seen.has(id)) return;
      seen.add(id);
      const canvas = document.querySelector<HTMLCanvasElement>(
        "canvas.globe-canvas",
      );
      target.arrivalEvidence.push({
        id,
        text: cue.textContent?.trim(),
        taskPresent: Boolean(document.querySelector(".expedition-feedback h3")),
        hidden: cue.getAttribute("aria-hidden"),
        duration: getComputedStyle(cue).animationDuration,
        stops: canvas?.dataset.routeStopCount,
        models: canvas?.dataset.landmarkCount,
      });
    }).observe(document, { childList: true, subtree: true });
  });
}
async function evidence(page: Page) {
  return page.evaluate(
    () =>
      (window as Window & { arrivalEvidence: ArrivalEvidence[] })
        .arrivalEvidence,
  );
}
async function saved(page: Page) {
  await expect(page.locator(".expedition-workbench")).toHaveAttribute(
    "data-expedition-save",
    "saved",
  );
}
async function prepare(page: Page, controlled = false) {
  if (controlled)
    await page.clock.install({ time: new Date("2026-10-21T12:00:00Z") });
  await observe(page);
  await page.goto("/?mode=expeditions&expedition=wonders-of-the-world");
  await expect(page.locator(".globe-stage")).toHaveAttribute(
    "data-status",
    "ready",
    { timeout: 15000 },
  );
  await page
    .getByRole("button", { name: "Start expedition", exact: true })
    .click();
  await saved(page);
  await page.getByLabel("Find a country").fill("Jordan");
  await page.getByRole("button", { name: "Jordan", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  await saved(page);
  await page
    .getByRole("button", { name: "Continue to next stop", exact: true })
    .click();
  await page.getByRole("radio", { name: "Mausoleum", exact: true }).check();
  if (controlled) await page.clock.pauseAt(new Date("2026-10-21T12:01:00Z"));
}
async function checkpoint(page: Page) {
  return page.evaluate(async () => {
    const request = indexedDB.open("globeplay-local-progress", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const read = db.transaction("metadata").objectStore("metadata").getAll();
    const values = await new Promise<
      { kind: string; payload: { packId: string; owner: string } }[]
    >((resolve, reject) => {
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
    db.close();
    return values.find(
      (value) =>
        value.kind === "expedition-progress" &&
        value.payload.packId === "wonders-of-the-world" &&
        value.payload.owner === "device",
    )?.payload;
  });
}
async function depart(page: Page) {
  await page
    .getByRole("button", { name: "Confirm answer", exact: true })
    .click();
  const flight = page.locator(".expedition-flight");
  await expect(flight).toBeVisible();
  return (await flight.getAttribute("data-flight-id"))!;
}
async function question(page: Page) {
  await expect(page.locator(".expedition-flight")).toHaveCount(0, {
    timeout: 15000,
  });
  await expect(page.locator(".expedition-feedback h3")).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Continue to next stop", exact: true }),
  ).toBeVisible();
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-route-stop-count",
    "2",
  );
  await expect(page.locator("canvas.globe-canvas")).toHaveAttribute(
    "data-landmark-count",
    "2",
  );
}

for (const releaseCamera of [false, true]) {
  test(`arrival is brief and nonblocking after natural flight${releaseCamera ? " with a released camera" : " while offline"}`, async ({
    page,
    context,
  }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await prepare(page, releaseCamera);
    const id = await depart(page);
    if (releaseCamera) await page.clock.runFor(32);
    const committed = await checkpoint(page);
    let releasedView: string | null = null;
    if (releaseCamera) {
      const point = await page.evaluate(() => {
        const rect = document
          .querySelector(".globe-viewport")!
          .getBoundingClientRect();
        for (const fraction of [0.3, 0.4, 0.5, 0.2, 0.6]) {
          const x = rect.left + rect.width / 2,
            y = rect.top + rect.height * fraction;
          if (document.elementFromPoint(x, y)?.tagName === "CANVAS")
            return { x, y };
        }
        return null;
      });
      expect(point).not.toBeNull();
      await page.mouse.move(point!.x, point!.y);
      await page.mouse.down();
      await page.mouse.move(point!.x + 55, point!.y, { steps: 4 });
      await page.mouse.up();
      await page.clock.fastForward(500);
      await expect(page.getByText(/Camera released/)).toBeAttached();
      releasedView = await page
        .locator(".stage-heading .eyebrow")
        .textContent();
      await page.clock.fastForward(3500);
      await page.clock.runFor(32);
      await expect(page.locator(".expedition-arrival")).toBeAttached();
      await expect(page.locator(".expedition-feedback h3")).toBeFocused();
      // Hold the existing animation at its midpoint for visual inspection only.
      // The answered stop feedback is already mounted and focused while time is paused.
      await page.locator(".expedition-arrival").evaluate((element) => {
        for (const animation of element.getAnimations()) {
          animation.pause();
          animation.currentTime = 90;
        }
      });
      await page.locator(".expedition-arrival").screenshot({
        path: info.outputPath("arrival-confirmation.png"),
      });
      await page.clock.resume();
    } else await context.setOffline(true);
    await question(page);
    await expect.poll(async () => (await evidence(page)).length).toBe(1);
    expect((await evidence(page))[0]).toMatchObject({
      id,
      text: "Location revealed",
      taskPresent: true,
      hidden: "true",
      duration: "0.18s",
      stops: "2",
      models: "2",
    });
    const report = JSON.parse(
      (await page
        .locator("canvas.globe-canvas")
        .getAttribute("data-flight-report"))!,
    );
    expect(report.reason).toBe("arrived");
    expect(report.following).toBe(!releaseCamera);
    if (releaseCamera)
      expect(await page.locator(".stage-heading .eyebrow").textContent()).toBe(
        releasedView,
      );
    await expect(page.locator(".expedition-arrival")).toHaveCount(0);
    expect(await checkpoint(page)).toEqual(committed);
    const evidencePath = info.outputPath("arrival-evidence.json");
    await writeFile(
      evidencePath,
      JSON.stringify(
        {
          observed: await evidence(page),
          report,
          checkpointBefore: committed,
          checkpointAfter: await checkpoint(page),
        },
        null,
        2,
      ),
    );
    await info.attach("arrival-evidence", {
      path: evidencePath,
      contentType: "application/json",
    });
    expect(
      (
        await new AxeBuilder({ page })
          .include(".expedition-workbench")
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath(
        releaseCamera ? "released-camera-question.png" : "arrival-question.png",
      ),
    });
    await context.setOffline(false);
    await page.reload();
    await question(page);
    expect(await evidence(page)).toEqual([]);
    expect(await checkpoint(page)).toEqual(committed);
    await expect(page.locator("canvas.globe-canvas")).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}

for (const phase of ["departing", "flying", "arriving"]) {
  test(`arrival is bypassed by repeated skip during ${phase}`, async ({
    page,
  }) => {
    await prepare(page, true);
    const id = await depart(page);
    await page.clock.runFor(32);
    const committed = await checkpoint(page);
    if (phase === "flying") await page.clock.fastForward(1800);
    if (phase === "arriving") await page.clock.fastForward(3550);
    await expect(page.locator(".expedition-flight")).toHaveAttribute(
      "data-phase",
      phase,
    );
    await page.getByRole("button", { name: "Skip travel" }).focus();
    await page.keyboard.press("Enter");
    await page.evaluate((id) => {
      for (let i = 0; i < 2; i++)
        window.dispatchEvent(
          new CustomEvent("globeplay:skip-flight", { detail: { id } }),
        );
    }, id);
    await page.clock.resume();
    await question(page);
    expect(await evidence(page)).toEqual([]);
    expect(await checkpoint(page)).toEqual(committed);
  });
}

for (const interruption of ["hidden", "context", "instant", "reduced motion"]) {
  test(`arrival is bypassed after ${interruption} interruption`, async ({
    page,
  }) => {
    await prepare(page, true);
    await depart(page);
    await page.clock.runFor(32);
    const committed = await checkpoint(page);
    if (interruption === "hidden") {
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      const progress = await page
        .locator(".expedition-flight progress")
        .getAttribute("value");
      await page.clock.fastForward(250);
      expect(
        await page.locator(".expedition-flight progress").getAttribute("value"),
      ).toBe(progress);
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: false,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
    } else if (interruption === "context") {
      await page.locator("canvas.globe-canvas").evaluate((canvas) => {
        (canvas as HTMLCanvasElement)
          .getContext("webgl2")!
          .getExtension("WEBGL_lose_context")!
          .loseContext();
      });
    } else if (interruption === "instant") {
      await page.evaluate(() => {
        const key = "globeplay-settings-v1";
        const settings = JSON.parse(
          localStorage.getItem(key) ??
            '{"schemaVersion":1,"workbenchCollapsed":{}}',
        );
        localStorage.setItem(
          key,
          JSON.stringify({ ...settings, expeditionTravel: "instant" }),
        );
        window.dispatchEvent(new StorageEvent("storage", { key }));
      });
    } else await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.runFor(32);
    await page.clock.resume();
    await question(page);
    const report = JSON.parse(
      (await page
        .locator("canvas.globe-canvas")
        .getAttribute("data-flight-report"))!,
    );
    expect(report.reason).toBe(
      interruption === "hidden"
        ? "interrupted"
        : interruption === "context"
          ? "context-lost"
          : interruption === "instant"
            ? "instant"
            : "reduced-motion",
    );
    expect(await evidence(page)).toEqual([]);
    expect(await checkpoint(page)).toEqual(committed);
    await page.reload();
    await question(page);
    expect(await evidence(page)).toEqual([]);
  });
}
