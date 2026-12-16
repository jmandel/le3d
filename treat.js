import { N } from "./forms";
// Edges are measured in the voxel lattice; sampled dots fall at voxel centers.
export function treatment(data, style, axis) {
  const positions = [],
    labels = [];
  const stride = [1, N, N * N],
    a = (axis + 1) % 3,
    b = (axis + 2) % 3;
  const point = [0, 0, 0];
  function push(u, v, c) {
    point[a] = u;
    point[b] = v;
    positions.push(point[0] / N - 0.5, point[1] / N - 0.5, point[2] / N - 0.5);
    labels.push(c - 1);
  }
  const dots = style === 2;
  for (let z = dots ? 1 : 3; z < N; z += dots ? 4 : 7) {
    point[axis] = z + 0.5;
    for (let y = dots ? 1 : 0; y < N; y += dots ? 4 : 1)
      for (let x = dots ? 1 : 0; x < N; x += dots ? 4 : 1) {
        let i = z * stride[axis] + x * stride[a] + y * stride[b],
          c = data[i];
        if (!c) continue;
        if (dots) {
          push(x + 0.5, y + 0.5, c);
          continue;
        }
        if (x === 0 || !data[i - stride[a]]) {
          push(x, y, c);
          push(x, y + 1, c);
        }
        if (x === N - 1 || data[i + stride[a]] !== c) {
          push(x + 1, y, c);
          push(x + 1, y + 1, c);
        }
        if (y === 0 || !data[i - stride[b]]) {
          push(x, y, c);
          push(x + 1, y, c);
        }
        if (y === N - 1 || data[i + stride[b]] !== c) {
          push(x, y + 1, c);
          push(x + 1, y + 1, c);
        }
      }
  }
  return { positions, labels };
}
