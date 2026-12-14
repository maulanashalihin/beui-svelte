/** Arrow geometry, ported from beUI React's tooltip/use-position.ts.
 * The stem + shape math is identical; only the React plumbing around it changed. */

export type TooltipSideName = 'top' | 'right' | 'bottom' | 'left';

/** `top` painted over `bottom`, as one opaque colour. Falls back to `top`. */
export function blend(top: string, bottom: string) {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context) return top;
  context.fillStyle = bottom;
  context.fillRect(0, 0, 1, 1);
  context.fillStyle = top;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  // A see-through background has nothing solid to blend onto.
  return a === 255 ? `rgb(${r}, ${g}, ${b})` : top;
}

/** The arrow element's box, which the arrow middleware centres along the edge. */
export const ARROW_SIZE = 12;
/** How far the tip reaches past the border's inner edge. */
export const ARROW_REACH = 6;

/**
 * How far a rounded edge has curved in from its straight line at `position`
 * along an edge of `length`, with corners of `radius`. Zero on the straight
 * stretch between the corners.
 */
function curveDepth(position: number, length: number, radius: number) {
  const offset =
    position < radius ? radius - position : position > length - radius ? position - (length - radius) : 0;
  if (offset <= 0) return 0;
  return radius - Math.sqrt(Math.max(radius * radius - offset * offset, 0));
}

/**
 * The arrow's two paths, in the surface's border-box coordinates. Each 45°
 * side runs from the tip until it meets the middle of the surface's border,
 * wherever that is: on a straight stretch, or partway round a pill's curved
 * end. The stroke covers only those two sides, so the border flows straight
 * into them. The fill closes a little inside the surface, hiding the stretch
 * of border the arrow sits on.
 */
export function arrowShape({
  side,
  center,
  width,
  height,
  radius,
  border,
}: {
  side: TooltipSideName;
  center: number;
  width: number;
  height: number;
  radius: number;
  border: number;
}) {
  const vertical = side === 'top' || side === 'bottom';
  const length = vertical ? width : height;
  // Work on one edge: `depth` runs inward from the edge's outer line, `along` runs down it.
  const tip = { depth: border - ARROW_REACH, along: center };
  // The border's centre line: the stroke meets it there, so the two line up.
  const line = border / 2;
  // Both sides follow the same rule, so an arrow a pixel off-centre stays symmetric.
  const curved =
    curveDepth(center - ARROW_SIZE / 2, length, radius) > 0 ||
    curveDepth(center + ARROW_SIZE / 2, length, radius) > 0;
  const meet = (direction: -1 | 1) => {
    // On a straight stretch the 45° side meets the border directly.
    if (!curved) {
      for (let t = 0; t <= ARROW_SIZE; t += 0.05) {
        const along = center + direction * t;
        const depth = tip.depth + t;
        if (depth >= line) return { depth, along };
      }
    }
    // On a pill's round end a 45° side passes outside the curve, or meets it
    // at a kink. Run the side tangent to the curve instead, so the border
    // flows into it without a corner.
    const curve = radius - line;
    const centre = { depth: radius, along: direction < 0 ? radius : length - radius };
    const dx = tip.depth - centre.depth;
    const dy = tip.along - centre.along;
    const distance = Math.hypot(dx, dy);
    if (distance <= curve) return { depth: line, along: center + direction * ARROW_REACH };
    const base = Math.atan2(dy, dx);
    const spread = Math.acos(curve / distance);
    const candidates = [base + spread, base - spread].map((angle) => ({
      depth: centre.depth + curve * Math.cos(angle),
      along: centre.along + curve * Math.sin(angle),
    }));
    // The tangent on this side of the tip.
    return direction < 0
      ? candidates[0].along < candidates[1].along
        ? candidates[0]
        : candidates[1]
      : candidates[0].along > candidates[1].along
        ? candidates[0]
        : candidates[1];
  };
  const start = meet(-1);
  const end = meet(1);
  const inside = Math.max(start.depth, end.depth) + border + 1;
  const point = ({ depth, along }: { depth: number; along: number }) => {
    const [x, y] =
      side === "right"
        ? [depth, along]
        : side === "left"
          ? [width - depth, along]
          : side === "bottom"
            ? [along, depth]
            : [along, height - depth];
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  return {
    fill: `M${point(tip)}L${point(start)}L${point({ depth: inside, along: start.along })}L${point({ depth: inside, along: end.along })}L${point(end)}Z`,
    stroke: `M${point(start)}L${point(tip)}L${point(end)}`,
  };
}
