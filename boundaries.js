// Clip smooth surfaces where they intersect, instead of reconstructing a
// single, sparsely sampled field across a sharp crease.
import * as T from "three";
import { N, volume } from "./forms";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";

export function boundaries(body, mat, field, colors) {
  const half = 0.5 - Math.floor(N * 0.065) / N;
  const { layers, holes, freq, p, k } = field;
  function add(geometry, surface) {
    const ids = new Uint8Array(geometry.attributes.position.count).fill(
      surface
    );
    geometry.setAttribute("surface", new T.BufferAttribute(ids, 1));
    body.add(new T.Mesh(geometry, mat));
  }
  if (holes) {
    for (let i = 0; i < layers; i++) {
      const lo = Math.max(-half, (i + 0.22) / layers - 0.5);
      const hi = Math.min(half, (i + 1) / layers - 0.5);
      if (hi > lo)
        add(
          new T.BoxGeometry(2 * half, 2 * half, hi - lo).translate(
            0,
            0,
            (hi + lo) / 2
          ),
          0
        );
    }
    holes.forEach(([axis, u, v, r], i) => {
      const cylinder = new T.CylinderGeometry(r, r, 2 * half, 160, 1, true);
      if (axis === 0) cylinder.rotateZ(Math.PI / 2);
      if (axis === 2) cylinder.rotateX(Math.PI / 2);
      const center = [u - 0.5, v - 0.5];
      center.splice(axis, 0, 0);
      add(cylinder.translate(...center), i + 1);
    });
  } else {
    // Continue the sheet through the boundary. The six flat end faces
    // evaluate the same trigonometric equation at fragment resolution.
    const res = 112;
    const mc = new MarchingCubes(
      res,
      mat,
      false,
      false,
      Math.ceil(freq * 39000)
    );
    mc.isolation = 0;
    volume({ shapes: [], field }, res, mc.field, 0, res, 0);
    mc.update();
    const geo = new T.BufferGeometry();
    for (const name of ["position", "normal"])
      geo.setAttribute(
        name,
        new T.BufferAttribute(
          mc.geometry.attributes[name].array.slice(0, 3 * mc.count),
          3
        )
      );
    const shift = 0.5 / res;
    add(geo.scale(0.5, 0.5, 0.5).translate(shift, shift, shift), 1);
    mc.geometry.dispose();
    add(new T.BoxGeometry(2 * half, 2 * half, 2 * half), 0);
  }
  mat.vertexColors = false;
  mat.userData.refine = true;

  mat.customProgramCacheKey = () => "boundary-" + (holes?.length || 0);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.inks = { value: colors };
    shader.uniforms.extent = { value: half };
    shader.uniforms.bandCount = { value: layers || 10 };
    if (holes)
      shader.uniforms.bores = { value: holes.map((h) => new T.Vector4(...h)) };
    else shader.uniforms.wave = { value: new T.Vector3(freq, p, k) };
    const varying = "varying vec3 point; varying float faceId;\n";
    shader.vertexShader =
      varying +
      "attribute float surface;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npoint=position; faceId=surface;"
      );
    const declarations = holes
      ? "uniform vec4 bores[" + holes.length + "];\n"
      : "uniform vec3 wave;\n";
    const clip = holes
      ? `
      if (faceId > 0.5) {
        float layer = fract(h);
        margin = min(margin, min(layer-.22,1.-layer)/bandCount);
      }
      for(int i=0;i<${holes.length};i++){
        vec4 bore=bores[i];
        vec2 plane=bore.x==0.?q.yz:(bore.x==1.?q.xz:q.xy);
        if(abs(float(i+1)-faceId)>.5)
          margin=min(margin,length(plane-bore.yz)-bore.w);
      }
      diffuseColor.rgb=inks[int(mod(floor(h),5.))];
    `
      : `
      if (faceId < .5) {
        vec3 a=q*wave.x + vec3(wave.yz,0.);
        margin=(.26-abs(dot(sin(a),cos(a.yzx))))/wave.x;
      }
      float edge=floor(h+.5);
      float aa=clamp(fwidth(h)*.5,.0001,.5);
      int index=int(mod(edge,5.));
      diffuseColor.rgb=mix(inks[(index+4)%5],inks[index],smoothstep(edge-aa,edge+aa,h));
    `;
    shader.fragmentShader =
      varying +
      declarations +
      "uniform vec3 inks[5]; uniform float extent; uniform float bandCount;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      vec3 q=point+.5;
      float h=q.z*bandCount;
      vec3 d=vec3(extent)-abs(point);
      float margin=faceId<.5 ? 1. : min(min(d.x,d.y),d.z);
      ${clip}
      if(margin < -.00012) discard;
    `
        )
        .replace(
          "#include <opaque_fragment>",
          "gl_FragColor=vec4(outgoingLight,diffuseColor.a);"
        );
  };
}
