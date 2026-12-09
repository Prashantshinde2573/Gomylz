"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./EnvironmentalImage.module.css";
import { FOLIAGE_SHADER } from "./foliageMotion";

type Props = { src: string; alt: string; scene: "cafe" | "terrace"; active: boolean };

const VERTEX = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = (aPosition + 1.0) * .5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

// Coordinates are art-directed against the unchanged 1672 × 941 photographs.
// Every sample outside the feathered subject masks uses the original pixel.
const FRAGMENT = `
precision highp float;
uniform sampler2D uPhoto;
uniform float uTime;
uniform float uCafe;
varying vec2 vUv;
const vec2 PHOTO = vec2(1672.0, 941.0);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
float ellipse(vec2 p, vec2 center, vec2 radius) {
  return 1.0-smoothstep(.62,1.0,length((p-center)/radius));
}
float box(vec2 p, vec2 lo, vec2 hi, float feather) {
  vec2 a=smoothstep(lo,lo+feather,p), b=1.0-smoothstep(hi-feather,hi,p);
  return a.x*a.y*b.x*b.y;
}
float strand(vec2 p, vec2 a, vec2 b, float radius) {
  vec2 direction=b-a;
  float along=clamp(dot(p-a,direction)/dot(direction,direction),0.0,1.0);
  return 1.0-smoothstep(radius*.42,radius,length(p-a-direction*along));
}
float vapor(vec2 p, vec2 cup, float phase) {
  vec2 q=vec2((p.x-cup.x)/30.0,(cup.y-p.y)/145.0);
  if(q.y<0.0 || q.y>1.45 || abs(q.x)>2.7) return 0.0;
  float t=uTime+phase;
  float bend=sin(q.y*6.0-t*.85)*(.10+q.y*.34)+sin(q.y*11.0+t*.45)*q.y*.14;
  float width=.15+q.y*.34;
  float plume=exp(-pow((q.x-bend)/width,2.0)*1.5);
  float curl=noise(vec2(q.x*3.5+sin(q.y*5.0-t),q.y*6.0-t*.72));
  float wisps=.34+.66*curl;
  float fade=smoothstep(0.0,.11,q.y)*(1.0-smoothstep(.62,1.4,q.y));
  return plume*wisps*fade*(.32+.09*sin(t*.6+q.y*3.0));
}
${FOLIAGE_SHADER}
void main() {
  vec2 uv=vec2(vUv.x,1.0-vUv.y);
  vec2 p=uv*PHOTO;
  vec3 original=texture2D(uPhoto,uv).rgb;
  vec3 color=original;
  float coverage=0.0;
  if(uCafe>.5) {
    // Loose cheek-side strands only. The parting, eyes, nose, mouth and ear
    // remain outside these narrow, tapered masks.
    float hair=max(strand(p,vec2(650.,199.),vec2(630.,245.),14.),max(strand(p,vec2(630.,245.),vec2(593.,278.),13.),strand(p,vec2(593.,278.),vec2(555.,333.),9.)));
    float freedom=smoothstep(190.,335.,p.y);
    vec2 hairWave=vec2((sin(uTime*1.31+p.y*.025)*5.7+sin(uTime*.77+p.y*.014)*2.0)*freedom,sin(uTime*1.05+p.y*.018)*1.8*freedom);
    vec3 hairSample=texture2D(uPhoto,(p+hairWave)/PHOTO).rgb;
    float originalDark=1.0-smoothstep(.25,.43,dot(original,vec3(.299,.587,.114)));
    float movedDark=1.0-smoothstep(.25,.43,dot(hairSample,vec3(.299,.587,.114)));
    hair*=max(originalDark,movedDark);

    vec4 plant=foliageAt(p,original);
    float subjects=plant.a+hair*(1.0-plant.a);
    vec3 subjectsColor=(plant.rgb+hairSample*hair*(1.0-plant.a))/max(subjects,.00001);

    // Existing steam keeps its own timing, independent of the breeze fields.
    float steam=min(vapor(p,vec2(863.0,568.0),0.0)+vapor(p,vec2(1065.0,700.0),3.7),.38);
    coverage=steam+subjects*(1.0-steam);
    color=(vec3(.98,.975,.955)*steam+subjectsColor*subjects*(1.0-steam))/max(coverage,.00001);
  } else {
    // Three cloud banks only: mountains, lake, buildings and furniture remain fixed.
    float clouds=max(ellipse(p,vec2(836.,261.),vec2(150.,38.)),max(ellipse(p,vec2(1040.,229.),vec2(155.,40.)),ellipse(p,vec2(1220.,207.),vec2(130.,35.))));
    // A two-phase flow field moves forward continuously. Each phase resets only
    // while its blend weight is zero, so there is no visible looping jump.
    float phase=fract(uTime/17.0), phaseB=fract(phase+.5);
    float blend=abs(phase*2.0-1.0);
    vec2 flowA=vec2((phase-.5)*78.0, sin(uTime*.16)*1.8);
    vec2 flowB=vec2((phaseB-.5)*78.0, sin(uTime*.16)*1.8);
    vec3 cloudA=texture2D(uPhoto,(p-flowA*clouds)/PHOTO).rgb;
    vec3 cloudB=texture2D(uPhoto,(p-flowB*clouds)/PHOTO).rgb;
    vec3 movingClouds=mix(cloudA,cloudB,blend);

    vec4 leaves=foliageAt(p,original);

    // Fabric anchored at the curtain rail; displacement increases down the drop.
    // Window joinery and the chair are deliberately outside this mask.
    float curtain=box(p,vec2(1.,0.),vec2(103.,520.),12.);
    float drop=smoothstep(0.,520.,p.y);
    vec2 fabric=vec2((sin(uTime*1.05+p.y*.008)*10.0+sin(uTime*1.42+p.y*.019)*3.8)*drop,sin(uTime*.94+p.x*.035)*2.4*drop);
    vec3 fabricSample=texture2D(uPhoto,(p+fabric*curtain)/PHOTO).rgb;
    float atmosphere=max(clouds,curtain);
    vec3 atmosphereColor=(movingClouds*clouds+fabricSample*curtain)/max(clouds+curtain,.00001);
    coverage=leaves.a+atmosphere*(1.0-leaves.a);
    color=(leaves.rgb+atmosphereColor*atmosphere*(1.0-leaves.a))/max(coverage,.00001);
  }
  gl_FragColor=vec4(color,coverage);
}`;

/** An unchanged photo is always available; the canvas animates only selected pixels. */
export function EnvironmentalImage({ src, alt, scene, active }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const playing = useRef(false);
  const wake = useRef<(() => void) | null>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [contextVersion, setContextVersion] = useState(0);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .08 });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    playing.current = active && visible;
    wake.current?.();
  }, [active, visible]);

  useEffect(() => {
    const surface = canvas.current!, image = photo.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const gl = surface.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
    if (!gl) return;
    let frame = 0, last = 0, elapsed = 0, loaded = false, disposed = false;
    let program: WebGLProgram | null = null, texture: WebGLTexture | null = null, buffer: WebGLBuffer | null = null;
    const shaders: WebGLShader[] = [];
    let time: WebGLUniformLocation | null = null;

    function compile(type: number, source: string) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source); gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) { gl!.deleteShader(shader); return null; }
      shaders.push(shader); return shader;
    }
    function paint(stamp: number) {
      frame = 0;
      if (disposed || !loaded || reduced.matches || document.hidden || !playing.current) { last = 0; return; }
      // 30 fps is sufficient for environmental movement and limits mobile work.
      if (!last || stamp-last >= 1000/30) {
        elapsed += last ? Math.min((stamp-last)/1000,.08) : 0;
        last = stamp;
        gl!.uniform1f(time, elapsed);
        gl!.drawArrays(gl!.TRIANGLE_STRIP,0,4);
      }
      frame = requestAnimationFrame(paint);
    }
    function resume() {
      if (reduced.matches) { setReady(false); cancelAnimationFrame(frame); frame=0; last=0; return; }
      if (loaded) setReady(true);
      if (!frame && loaded && playing.current && !document.hidden) frame=requestAnimationFrame(paint);
    }
    function measure() {
      const rect = surface.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio || 1,1.5,1280/Math.max(1,rect.width));
      const width = Math.max(1,Math.round(rect.width*ratio)), height = Math.max(1,Math.round(rect.height*ratio));
      if(surface.width!==width || surface.height!==height) { surface.width=width; surface.height=height; }
      gl!.viewport(0,0,width,height);
      if (loaded && !reduced.matches) { gl!.uniform1f(time,elapsed); gl!.drawArrays(gl!.TRIANGLE_STRIP,0,4); }
    }
    function initialize() {
      if (disposed || loaded || !image.naturalWidth) return;
      const vertex=compile(gl!.VERTEX_SHADER,VERTEX), fragment=compile(gl!.FRAGMENT_SHADER,FRAGMENT);
      if (!vertex || !fragment) return;
      program=gl!.createProgram()!;
      gl!.attachShader(program,vertex); gl!.attachShader(program,fragment); gl!.linkProgram(program);
      if(!gl!.getProgramParameter(program,gl!.LINK_STATUS)) return;
      gl!.useProgram(program);
      buffer=gl!.createBuffer(); gl!.bindBuffer(gl!.ARRAY_BUFFER,buffer);
      gl!.bufferData(gl!.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl!.STATIC_DRAW);
      const position=gl!.getAttribLocation(program,"aPosition");
      gl!.enableVertexAttribArray(position); gl!.vertexAttribPointer(position,2,gl!.FLOAT,false,0,0);
      texture=gl!.createTexture(); gl!.bindTexture(gl!.TEXTURE_2D,texture);
      gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_WRAP_S,gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_WRAP_T,gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MAG_FILTER,gl!.LINEAR);
      // A mipmapped upload preserves fine photographic detail when the scene is
      // displayed small. WebGL 1 requires power-of-two dimensions for mipmaps.
      const upload = document.createElement("canvas");
      upload.width = 2 ** Math.ceil(Math.log2(image.naturalWidth));
      upload.height = 2 ** Math.ceil(Math.log2(image.naturalHeight));
      const uploadContext = upload.getContext("2d");
      if (uploadContext) {
        uploadContext.imageSmoothingQuality = "high";
        uploadContext.drawImage(image,0,0,upload.width,upload.height);
        gl!.texImage2D(gl!.TEXTURE_2D,0,gl!.RGBA,gl!.RGBA,gl!.UNSIGNED_BYTE,upload);
        gl!.generateMipmap(gl!.TEXTURE_2D);
        gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MIN_FILTER,gl!.LINEAR_MIPMAP_LINEAR);
      } else {
        gl!.texImage2D(gl!.TEXTURE_2D,0,gl!.RGBA,gl!.RGBA,gl!.UNSIGNED_BYTE,image);
        gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MIN_FILTER,gl!.LINEAR);
      }
      gl!.uniform1i(gl!.getUniformLocation(program,"uPhoto"),0);
      gl!.uniform1f(gl!.getUniformLocation(program,"uCafe"),scene==="cafe"?1:0);
      time=gl!.getUniformLocation(program,"uTime");
      loaded=true; measure(); resume();
    }
    function lost(event: Event) { event.preventDefault(); cancelAnimationFrame(frame); frame=0; setReady(false); }
    function restored() { if(!disposed) setContextVersion(value=>value+1); }
    const resize = new ResizeObserver(measure); resize.observe(surface);
    wake.current=resume;
    image.addEventListener("load",initialize);
    surface.addEventListener("webglcontextlost",lost);
    surface.addEventListener("webglcontextrestored",restored);
    document.addEventListener("visibilitychange",resume);
    reduced.addEventListener("change",resume);
    if(image.complete) initialize();
    return () => {
      disposed=true; wake.current=null; cancelAnimationFrame(frame); resize.disconnect();
      image.removeEventListener("load",initialize); document.removeEventListener("visibilitychange",resume);
      reduced.removeEventListener("change",resume); surface.removeEventListener("webglcontextlost",lost); surface.removeEventListener("webglcontextrestored",restored);
      if(buffer) gl.deleteBuffer(buffer); if(texture) gl.deleteTexture(texture); if(program) gl.deleteProgram(program);
      shaders.forEach(shader=>gl.deleteShader(shader));
    };
  }, [src, scene, contextVersion]);

  return <div ref={root} className={styles.scene} data-playing={active && visible}>
    <img ref={photo} src={src} alt={alt} loading="lazy" className={styles.photo}/>
    <canvas ref={canvas} className={styles.environment} data-ready={ready} aria-hidden="true"/>
  </div>;
}
