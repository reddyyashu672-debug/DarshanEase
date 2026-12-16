import * as THREE from 'three';

/**
 * Separable box blur pass on a Float32Array grayscale grid for smooth displacement surfaces.
 */
const smoothDepthGrid = (src, w, h, passes = 2) => {
  let current = new Float32Array(src);
  let next = new Float32Array(w * h);

  for (let p = 0; p < passes; p += 1) {
    // Horizontal pass
    for (let y = 0; y < h; y += 1) {
      const row = y * w;
      for (let x = 0; x < w; x += 1) {
        let sum = 0;
        let count = 0;
        for (let k = -2; k <= 2; k += 1) {
          const nx = x + k;
          if (nx >= 0 && nx < w) {
            sum += current[row + nx];
            count += 1;
          }
        }
        next[row + x] = sum / count;
      }
    }
    // Vertical pass
    for (let x = 0; x < w; x += 1) {
      for (let y = 0; y < h; y += 1) {
        let sum = 0;
        let count = 0;
        for (let k = -2; k <= 2; k += 1) {
          const ny = y + k;
          if (ny >= 0 && ny < h) {
            sum += next[ny * w + x];
            count += 1;
          }
        }
        current[y * w + x] = sum / count;
      }
    }
  }
  return current;
};

const rgbToHex = (r, g, b) =>
  `#${[r, g, b]
    .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
    .join('')}`;

/**
 * Fetches an image cleanly with CORS enabled (avoiding tainted non-CORS browser cache),
 * analyzes pixel luminance/edges/perspective to build a 3D depth displacement map,
 * and returns a consistent camera motion profile across all destinations.
 */
export const buildImageDepthSceneData = async (imageUrl) => {
  if (!imageUrl) {
    return { valid: false, reason: 'No photograph available for this destination.' };
  }

  let objectUrl = '';
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image failed to load cleanly'));

      fetch(imageUrl, { mode: 'cors' })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.blob();
        })
        .then((blob) => {
          objectUrl = URL.createObjectURL(blob);
          el.src = objectUrl;
        })
        .catch(() => {
          // Direct crossOrigin fallback if same-origin
          el.src = imageUrl;
        });
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (natW < 200 || natH < 140) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      return {
        valid: false,
        reason: 'Photograph resolution is too low to generate convincing 3D relief.',
      };
    }

    const aspect = THREE.MathUtils.clamp(natW / natH, 0.75, 2.2);
    const gridW = 192;
    const gridH = Math.max(96, Math.round(gridW / aspect));

    const canvas = document.createElement('canvas');
    canvas.width = gridW;
    canvas.height = gridH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, gridW, gridH);

    // Will throw SecurityError if tainted
    const pixels = ctx.getImageData(0, 0, gridW, gridH).data;
    const total = gridW * gridH;
    const lum = new Float32Array(total);
    const rawDepth = new Float32Array(total);

    let rAcc = 0;
    let gAcc = 0;
    let bAcc = 0;

    for (let i = 0; i < total; i += 1) {
      const idx = i * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      lum[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      rAcc += r;
      gAcc += g;
      bAcc += b;
    }

    let sumDepth = 0;

    for (let y = 0; y < gridH; y += 1) {
      const yNorm = y / (gridH - 1); // 0 = top sky, 1 = bottom foreground
      for (let x = 0; x < gridW; x += 1) {
        const i = y * gridW + x;
        const pIdx = i * 4;
        const r = pixels[pIdx] / 255;
        const g = pixels[pIdx + 1] / 255;
        const b = pixels[pIdx + 2] / 255;

        // Sobel gradient salience (architectural details / spires / facades stand forward)
        const xm = Math.max(0, x - 1);
        const xp = Math.min(gridW - 1, x + 1);
        const ym = Math.max(0, y - 1);
        const yp = Math.min(gridH - 1, y + 1);
        const gx = Math.abs(lum[y * gridW + xp] - lum[y * gridW + xm]);
        const gy = Math.abs(lum[yp * gridW + x] - lum[ym * gridW + x]);
        const edge = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 3.4);

        // Sky / open upper horizon tends to be smooth, cool-tinted, upper third
        const isSkyLike = yNorm < 0.42 && edge < 0.2 && b >= r * 0.92;
        const skyRecess = isSkyLike ? (0.45 - yNorm) * 0.6 : 0;

        // Perspective base (bottom ground leans forward, central subject lifts forward via edge + warm contrast)
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const saturation = maxC > 0 ? (maxC - minC) / maxC : 0;
        const centerFocusX = 1 - Math.abs(x / (gridW - 1) - 0.5) * 1.1;

        const d = THREE.MathUtils.clamp(
          0.22 +
            yNorm * 0.36 +
            edge * 0.34 +
            saturation * 0.14 +
            centerFocusX * edge * 0.16 -
            skyRecess,
          0,
          1
        );

        rawDepth[i] = d;
        sumDepth += d;
      }
    }

    const smoothed = smoothDepthGrid(rawDepth, gridW, gridH, 2);

    // Measure actual depth variance to guard against flat/blank images
    const mean = sumDepth / total;
    let sqDiff = 0;
    for (let i = 0; i < total; i += 1) {
      const diff = smoothed[i] - mean;
      sqDiff += diff * diff;
    }
    const variance = sqDiff / total;

    if (variance < 0.0035) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      return {
        valid: false,
        reason: 'This image lacks enough tonal depth separation for a reliable 3D effect.',
      };
    }

    // Encode grayscale displacement texture cleanly onto canvas
    const depthCanvas = document.createElement('canvas');
    depthCanvas.width = gridW;
    depthCanvas.height = gridH;
    const dCtx = depthCanvas.getContext('2d');
    const depthImgData = dCtx.createImageData(gridW, gridH);
    for (let i = 0; i < total; i += 1) {
      const val = Math.round(THREE.MathUtils.clamp(smoothed[i], 0, 1) * 255);
      const idx = i * 4;
      depthImgData.data[idx] = val;
      depthImgData.data[idx + 1] = val;
      depthImgData.data[idx + 2] = val;
      depthImgData.data[idx + 3] = 255;
    }
    dCtx.putImageData(depthImgData, 0, 0);

    const colorTexture = new THREE.Texture(img);
    colorTexture.colorSpace = THREE.SRGBColorSpace;
    colorTexture.minFilter = THREE.LinearFilter;
    colorTexture.magFilter = THREE.LinearFilter;
    colorTexture.needsUpdate = true;

    const displacementTexture = new THREE.CanvasTexture(depthCanvas);
    displacementTexture.minFilter = THREE.LinearFilter;
    displacementTexture.magFilter = THREE.LinearFilter;
    displacementTexture.needsUpdate = true;

    // Extract image palette & destination-unique animation profile
    const avgR = rAcc / total;
    const avgG = gAcc / total;
    const avgB = bAcc / total;
    const accentHex = rgbToHex(
      Math.min(255, avgR * 1.35 + 45),
      Math.min(255, avgG * 1.25 + 35),
      Math.min(255, avgB * 1.05 + 20)
    );
    const backdropHex = rgbToHex(avgR * 0.24, avgG * 0.2, avgB * 0.26);

    const planeHeight = 3.2;
    const planeWidth = planeHeight * aspect;

    // Consistent 3D animation layout & interaction parameters reused for every destination
    const motionProfile = {
      focusWorld: [0, 0.06, 0.15],
      driftFreqX: 0.32,
      driftFreqY: 0.24,
      driftAmpX: 0.56,
      driftAmpY: 0.2,
      depthBreathAmp: 0.28,
      baseDistance: Math.max(4.6, planeWidth * 0.92),
      pushInDistance: Math.max(3.35, planeWidth * 0.66),
      reliefAngleX: 0.92,
      particleSpeed: 0.18,
      particleDirection: 1,
    };

    return {
      valid: true,
      objectUrl,
      aspect,
      planeWidth,
      planeHeight,
      depthVariance: variance,
      colorTexture,
      displacementTexture,
      palette: {
        accentHex,
        backdropHex,
      },
      motionProfile,
    };
  } catch {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    return {
      valid: false,
      reason: 'Unable to extract depth layers from this image cleanly (CORS or decoding restriction).',
    };
  }
};
