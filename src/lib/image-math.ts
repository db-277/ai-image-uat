import { Matrix } from 'ml-matrix'

// Homogeneous 3x3 transform foundation for future perspective/canvas operations.
export function createImageTransform(scale = 1, translateX = 0, translateY = 0) {
  return new Matrix([
    [scale, 0, translateX],
    [0, scale, translateY],
    [0, 0, 1],
  ])
}
