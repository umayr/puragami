// Magnet pocket sizing shared by the editor and the export geometry (no three.js here).
export const MAGNET_CLEARANCE = 0.15; // mm added to the radius for a press or glue fit
export const MAGNET_DEPTH_CLEARANCE = 0.2; // mm so the magnet sits flush or slightly below
export const MAGNET_SKIN = 0.6; // mm of base kept above the pocket floor

/** Minimum base thickness that leaves a printable skin above a magnet pocket. */
export const magnetBaseThickness = (magnetDepth) =>
  Number((magnetDepth + MAGNET_DEPTH_CLEARANCE + MAGNET_SKIN).toFixed(2));
