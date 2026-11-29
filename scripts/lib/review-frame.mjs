// @ts-check
/** One browser adapter for opening, payoff and regular review stills. */
export async function renderReviewStill(page, t, { samples = 'auto', shutter = .5, tol = null } = {}) {
  return page.evaluate(([time, mode, exposure, tolerance]) => window.__anim.still(time, {
    samples: mode === 'auto' ? 'auto' : Number(mode), shutter: exposure, tol: tolerance ?? undefined,
  }), [t, samples, shutter, tol]);
}
