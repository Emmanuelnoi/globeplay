export type GlobeCapabilityTier = "low" | "balanced" | "high";

export interface GlobeCapabilityInput {
  devicePixelRatio: number;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  mobile: boolean;
}

export interface GlobeCapabilities {
  tier: GlobeCapabilityTier;
  pixelRatio: number;
  sphereSegments: number;
  sphereRows: number;
  starCount: number;
  antialias: boolean;
}

export function globeEarthTextureUrl(tier: GlobeCapabilityTier) {
  return tier === "low"
    ? "/textures/earth-mobile.webp"
    : "/textures/earth2048.jpg";
}

export function resolveGlobeCapabilities({
  devicePixelRatio,
  deviceMemory = 4,
  hardwareConcurrency = 4,
  mobile,
}: GlobeCapabilityInput): GlobeCapabilities {
  const safePixelRatio = Math.max(1, devicePixelRatio || 1);
  const lowTier =
    (mobile && (deviceMemory <= 4 || hardwareConcurrency <= 4)) ||
    deviceMemory < 3 ||
    hardwareConcurrency < 3;

  if (lowTier) {
    return {
      tier: "low",
      pixelRatio: Math.min(safePixelRatio, 1),
      sphereSegments: 48,
      sphereRows: 32,
      starCount: 320,
      antialias: false,
    };
  }

  if (mobile || deviceMemory < 8 || hardwareConcurrency < 8) {
    return {
      tier: "balanced",
      pixelRatio: Math.min(safePixelRatio, 1.5),
      sphereSegments: 72,
      sphereRows: 48,
      starCount: 520,
      antialias: true,
    };
  }

  return {
    tier: "high",
    pixelRatio: Math.min(safePixelRatio, 2),
    sphereSegments: 96,
    sphereRows: 64,
    starCount: 720,
    antialias: true,
  };
}

export function detectGlobeCapabilities(): GlobeCapabilities {
  const navigatorWithMemory = navigator as Navigator & {
    deviceMemory?: number;
  };
  const mobile =
    window.matchMedia?.("(pointer: coarse)").matches === true ||
    window.innerWidth < 720;

  return resolveGlobeCapabilities({
    devicePixelRatio: window.devicePixelRatio || 1,
    deviceMemory: navigatorWithMemory.deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
    mobile,
  });
}
