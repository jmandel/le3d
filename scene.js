import { treatment } from "./treat";
import * as T from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { N, rgb } from "./forms";
const V = (...p) => new T.Vector3(...p);
export function studio(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(1050, 1050, false);
  renderer.localClippingEnabled = true;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-0.95, 0.95, 0.95, -0.95, 0.1, 12);
  camera.up.set(0, 0, 1);
  const light = new T.DirectionalLight(0xfff6e7, 2.2);
  light.position.set(-1, -3, 5);
  const rim = new T.DirectionalLight(0xe4f3ff, 1.1);
  rim.position.set(2, 4, 1);
  scene.add(light, rim, new T.AmbientLight(0xffffff, 1.72));
  const body = new T.Group();
  scene.add(body);
  const wire = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)),
    new T.LineBasicMaterial({
      color: 0x272922,
      transparent: true,
      opacity: 0.56,
    })
  );
  const pane = new T.Group();
  const plane = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0x305dff,
      transparent: true,
      opacity: 0.095,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );
  const border = new T.LineSegments(
    new T.EdgesGeometry(plane.geometry),
    new T.LineBasicMaterial({
      color: 0x203dee,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    })
  );
  border.renderOrder = 5;
  pane.add(plane, border);
  scene.add(wire, pane);
  let mat,
    clip = new T.Plane();
  const geometries = [
    new T.SphereGeometry(1, 20, 14),
    new T.CylinderGeometry(1, 1, 1, 12),
    new T.BoxGeometry(1, 1, 1),
  ];
  const up = V(0, 1, 0),
    obj = new T.Object3D();
  function model(recipe, data, pal, style, axis) {
    for (let mesh of [...body.children]) {
      body.remove(mesh);
      if (mesh.isInstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
    mat?.dispose();
    const colors = rgb(pal).map((c) => new T.Color(c));
    if (style) {
      const { positions, labels } = treatment(data, style, axis);
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      const color = new Float32Array(labels.length * 3);
      labels.forEach((id, i) => colors[id].toArray(color, i * 3));
      geo.setAttribute("color", new T.BufferAttribute(color, 3));
      if (style === 1) {
        mat = new T.LineBasicMaterial({ vertexColors: true });
        body.add(new T.LineSegments(geo, mat));
      } else {
        mat = new T.PointsMaterial({ vertexColors: true, size: 5 });
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "void main() {",
            "void main() { if (length(gl_PointCoord-vec2(.5))>.48) discard;"
          );
        };
        body.add(new T.Points(geo, mat));
      }
      return;
    }
    mat = new T.MeshLambertMaterial({
      vertexColors: !!recipe.field,
      side: T.DoubleSide,
    });
    if (recipe.field) {
      // Interpolate the boundary of the same sampled solid used by the slice viewer.
      let res = N / 2,
        mc = new MarchingCubes(res, mat, false, true, 265000);
      mc.isolation = 0.5;
      for (let z = 0, i = 0; z < res; z++)
        for (let y = 0; y < res; y++)
          for (let x = 0; x < res; x++, i++) {
            let c = data[2 * (x + N * (y + N * z))];
            if (c) {
              mc.field[i] = 1;
              let col = colors[c - 1];
              mc.palette.set([col.r * 2, col.g * 2, col.b * 2], i * 3);
            }
          }
      mc.update();
      mc.scale.setScalar(0.5);
      mc.position.setScalar(0.5 / N);
      body.add(mc);
      return;
    }
    let groups = [[], [], []];
    for (const shape of recipe.shapes) {
      groups[shape.t].push(shape);
      if (shape.t === 1) {
        groups[0].push(shape, { ...shape, a: shape.b });
      }
    }
    groups.forEach((group, t) => {
      if (!group.length) return;
      const mesh = new T.InstancedMesh(geometries[t], mat, group.length);
      group.forEach(({ a, b, s, c }, i) => {
        obj.position.set(...a).addScalar(-0.5);
        obj.quaternion.identity();
        if (t === 1) {
          let v = V(...b).sub(V(...a));
          obj.position.addScaledVector(v, 0.5);
          obj.scale.set(s, v.length(), s);
          obj.quaternion.setFromUnitVectors(up, v.normalize());
        } else if (t === 2) obj.scale.set(...b);
        else obj.scale.setScalar(s);
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
        mesh.setColorAt(i, colors[c]);
      });
      body.add(mesh);
    });
  }
  function draw({ yaw, tilt, axis, depth, show, cut, zoom }) {
    camera.position
      .set(
        Math.cos(yaw) * Math.cos(tilt),
        Math.sin(yaw) * Math.cos(tilt),
        Math.sin(tilt)
      )
      .multiplyScalar(4);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.lookAt(0, 0, 0);
    let normal = V().setComponent(axis, 1),
      h = (depth + 0.5) / N - 0.5;
    pane.visible = show;
    pane.position.copy(normal).multiplyScalar(h);
    pane.quaternion.setFromUnitVectors(V(0, 0, 1), normal);
    clip.setFromNormalAndCoplanarPoint(
      normal.multiplyScalar(-1),
      pane.position
    );
    if (mat.isPointsMaterial) mat.size = 5 * zoom;
    mat.clippingPlanes = cut ? [clip] : null;
    renderer.render(scene, camera);
  }
  return { model, draw };
}

// Orthographic projection for browsers without WebGL. A depth buffer keeps the nearest voxel.
export function fallback(canvas) {
  const c = canvas.getContext("2d");
  canvas.width = canvas.height = 560;
  let labels, colors, alt, method;
  return {
    model(_, data, pal, style, axis) {
      labels = data;
      colors = rgb(pal);
      method = style;
      alt = style ? treatment(data, style, axis) : null;
    },
    draw({ yaw, tilt, axis, depth, show, cut, zoom }) {
      let u = Math.cos(yaw),
        v = Math.sin(yaw),
        w = Math.cos(tilt),
        t = Math.sin(tilt),
        scale = (560 / 1.9) * zoom;
      const pt = ([x, y, z]) => [
        280 + scale * (y * u - x * v),
        280 - scale * (z * w - (x * u + y * v) * t),
      ];
      const img = c.createImageData(560, 560),
        zbuf = new Float32Array(560 * 560).fill(-2);
      if (alt) {
        c.clearRect(0, 0, 560, 560);
        for (let i = 0; i < alt.labels.length; i += method === 1 ? 2 : 1) {
          const pos = alt.positions.slice(i * 3, i * 3 + 3);
          if (cut && pos[axis] > (depth + 0.5) / N - 0.5) continue;
          const [x, y] = pt(pos);
          c.fillStyle = c.strokeStyle =
            "#" + colors[alt.labels[i]].toString(16).padStart(6, "0");
          c.beginPath();
          if (method === 2) {
            c.arc(x, y, 1.4 * zoom, 0, Math.PI * 2);
            c.fill();
          } else {
            c.moveTo(x, y);
            c.lineTo(...pt(alt.positions.slice(i * 3 + 3, i * 3 + 6)));
            c.stroke();
          }
        }
      } else {
        for (let k = 0, idx = 0; k < N; k++)
          for (let j = 0; j < N; j++)
            for (let i = 0; i < N; i++, idx++) {
              if (!labels[idx] || (cut && [i, j, k][axis] > depth)) continue;
              const x = (i + 0.5) / N - 0.5,
                y = (j + 0.5) / N - 0.5,
                z = (k + 0.5) / N - 0.5;
              let [a, b] = pt([x, y, z]),
                d = (x * u + y * v) * w + z * t,
                rgb = colors[labels[idx] - 1];
              let shade = 0.86 + 0.2 * d;
              for (let h = 0; h < 3; h++)
                for (let l = 0; l < 3; l++) {
                  let pos = (Math.floor(b) + h) * 560 + Math.floor(a) + l;
                  if (d <= zbuf[pos]) continue;
                  zbuf[pos] = d;
                  img.data.set(
                    [
                      (rgb >> 16) * shade,
                      ((rgb >> 8) & 255) * shade,
                      (rgb & 255) * shade,
                      255,
                    ],
                    pos * 4
                  );
                }
            }
        c.putImageData(img, 0, 0);
      }
      c.strokeStyle = "#2227";
      for (let i = 0; i < 8; i++)
        for (let j = 1; j <= 4; j *= 2)
          if (!(i & j)) {
            let vertex = (i) => pt([1, 2, 4].map((a) => (i & a ? 0.5 : -0.5)));
            c.beginPath();
            c.moveTo(...vertex(i));
            c.lineTo(...vertex(i + j));
            c.stroke();
          }
      if (show) {
        c.beginPath();
        for (let i of [0, 1, 3, 2]) {
          let a = [i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5];
          a.splice(axis, 0, (depth + 0.5) / N - 0.5);
          c.lineTo(...pt(a));
        }
        c.closePath();
        c.fillStyle = "#2048fc15";
        c.strokeStyle = "#2048fc";
        c.fill();
        c.stroke();
      }
    },
  };
}
