import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { boundaries } from "./boundaries";
import { treatment } from "./treat";
import * as T from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { N, rgb, volume } from "./forms";
const V = (...p) => new T.Vector3(...p);
export function studio(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  // Keep enough samples for thin strokes on regular and high-DPI displays.
  // Cap the multisampled buffer so fullscreen and zoom stay bounded.
  let size = 0;
  function resize() {
    const side = Math.min(canvas.clientWidth, canvas.clientHeight);
    const next = Math.min(
      2048,
      Math.max(1050, Math.ceil(side * Math.max(2, devicePixelRatio * 1.25)))
    );
    if (next === size) return;
    size = next;
    renderer.setSize(size, size, false);
  }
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
    new T.SphereGeometry(1, 28, 20),
    new T.CylinderGeometry(1, 1, 1, 24),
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
        mat = new T.PointsMaterial({
          vertexColors: true,
          size: 5,
          alphaToCoverage: true,
        });
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader
            .replace(
              "void main() {",
              "void main() { float radius = length(gl_PointCoord-vec2(.5)); float aa = fwidth(radius); if (radius > .5) discard;"
            )
            .replace(
              "#include <opaque_fragment>",
              "diffuseColor.a *= 1.0-smoothstep(.5-aa,.5,radius); gl_FragColor = vec4(outgoingLight, diffuseColor.a);"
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
      const { lumps } = recipe.field;
      if (!lumps) return boundaries(body, mat, recipe.field, colors);
      const res = N / 2;
      const mc = new MarchingCubes(res, mat, false, false, 96000);
      mc.isolation = 0;
      // Only droplets of the same pigment fuse. Intersecting shells
      // meet at their actual surfaces rather than a grid of color labels.
      colors.forEach((color, i) => {
        mc.reset();
        volume(
          {
            shapes: [],
            field: { lumps: lumps.filter((l) => l[4] === i + 1) },
          },
          res,
          mc.field
        );
        mc.update();
        const geometry = new T.BufferGeometry();
        for (const attr of ["position", "normal"]) {
          const src = mc.geometry.getAttribute(attr);
          geometry.setAttribute(
            attr,
            new T.BufferAttribute(src.array.slice(0, mc.count * 3), 3)
          );
        }
        const tint = new Float32Array(mc.count * 3);
        for (let k = 0; k < mc.count; k++) color.toArray(tint, 3 * k);
        geometry.setAttribute("color", new T.BufferAttribute(tint, 3));
        const shell = new T.Mesh(geometry, mat);
        shell.scale.setScalar(0.5);
        shell.position.setScalar(0.5 / res);
        body.add(shell);
      });
      mc.geometry.dispose();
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
  // MSAA covers triangle silhouettes but misses edges cut inside a fragment.
  // Once motion stops, sample four subpixel positions into one reusable target.
  let timer, target, quad;
  function refine() {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
    if (!target) {
      target = new T.WebGLRenderTarget(size, size, {
        colorSpace: T.SRGBColorSpace,
      });
      quad = new FullScreenQuad(
        new T.ShaderMaterial({
          uniforms: { frame: { value: target.texture }, phase: { value: 0 } },
          vertexShader:
            "varying vec2 coords; void main(){coords=uv; gl_Position=vec4(position.xy,0.,1.);}",
          fragmentShader: `uniform sampler2D frame; uniform float phase; varying vec2 coords;
        void main(){
          gl_FragColor=texture2D(frame,coords);
          #include <colorspace_fragment>
          // Stagger rounding so four copies of a flat color sum to its exact byte value.
          gl_FragColor=floor((gl_FragColor*255.+phase)*.25)/255.;
        }`,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          blending: T.AdditiveBlending,
          premultipliedAlpha: true,
        })
      );
    }
    target.setSize(size, size);
    renderer.autoClear = false;
    try {
      renderer.clear();
      let phase = 0;
      for (const [x, y] of [
        [-0.375, -0.125],
        [0.125, -0.375],
        [0.375, 0.125],
        [-0.125, 0.375],
      ]) {
        camera.setViewOffset(size, size, x, y, size, size);
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        quad.material.uniforms.phase.value = phase++ + 0.5;
        quad.render(renderer);
      }
    } finally {
      renderer.setRenderTarget(null);
      renderer.autoClear = true;
      camera.clearViewOffset();
    }
  }
  function draw({ yaw, tilt, axis, depth, show, cut, zoom }) {
    resize();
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
    if (mat.isPointsMaterial) mat.size = (5 * zoom * size) / 1050;
    mat.clippingPlanes = cut ? [clip] : null;
    clearTimeout(timer);
    timer = null;
    renderer.render(scene, camera);
    if (mat.userData.refine) timer = setTimeout(refine, 160);
  }
  return { model, draw, refine };
}

// Orthographic projection for browsers without WebGL. A depth buffer keeps the nearest voxel.
export function fallback(canvas) {
  const c = canvas.getContext("2d");
  const size = 1050;
  canvas.width = canvas.height = size;
  const img = c.createImageData(size, size),
    zbuf = new Float32Array(size * size);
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
        scale = (size / 1.9) * zoom;
      const pt = ([x, y, z]) => [
        size / 2 + scale * (y * u - x * v),
        size / 2 - scale * (z * w - (x * u + y * v) * t),
      ];

      if (alt) {
        c.clearRect(0, 0, size, size);
        for (let i = 0; i < alt.labels.length; i += method === 1 ? 2 : 1) {
          const pos = alt.positions.slice(i * 3, i * 3 + 3);
          if (cut && pos[axis] > (depth + 0.5) / N - 0.5) continue;
          const [x, y] = pt(pos);
          c.fillStyle = c.strokeStyle =
            "#" + colors[alt.labels[i]].toString(16).padStart(6, "0");
          c.beginPath();
          if (method === 2) {
            c.arc(x, y, 2.5 * zoom, 0, Math.PI * 2);
            c.fill();
          } else {
            c.moveTo(x, y);
            c.lineTo(...pt(alt.positions.slice(i * 3 + 3, i * 3 + 6)));
            c.stroke();
          }
        }
      } else {
        img.data.fill(0);
        zbuf.fill(-2);
        const diameter = Math.ceil((scale / N) * 1.45),
          radius = diameter / 2;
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
              const x0 = Math.round(a - radius),
                y0 = Math.round(b - radius);
              for (
                let py = Math.max(0, y0);
                py < Math.min(size, y0 + diameter);
                py++
              )
                for (
                  let px = Math.max(0, x0);
                  px < Math.min(size, x0 + diameter);
                  px++
                ) {
                  const pos = py * size + px;
                  if (d <= zbuf[pos]) continue;
                  zbuf[pos] = d;
                  img.data[4 * pos] = (rgb >> 16) * shade;
                  img.data[4 * pos + 1] = ((rgb >> 8) & 255) * shade;
                  img.data[4 * pos + 2] = (rgb & 255) * shade;
                  img.data[4 * pos + 3] = 255;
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
