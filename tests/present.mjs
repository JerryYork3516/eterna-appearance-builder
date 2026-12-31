// A DOM state change can precede the corresponding WebGL draw. Wait for the
// queued paint and read back one pixel, so the next input never races an
// unbounded queue of draws. Frame comparisons still read the entire buffer.
export async function presented(page) {
  await page
    .locator("canvas")
    .first()
    .evaluate(async (canvas) => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const gl = canvas.getContext("webgl2");
      if (
        !gl ||
        gl.isContextLost() ||
        !gl.drawingBufferWidth ||
        !gl.drawingBufferHeight
      )
        throw new Error("WebGL surface unavailable");
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      const error = gl.getError();
      if (error !== gl.NO_ERROR)
        throw new Error("WebGL readback failed " + error);
    });
}
