/** Source-photo coordinates. Leaves rotate at their petiole; pots and flowers
 * are intentionally outside every envelope. No whole-plant displacement. */
type Leaf = { base: [number, number]; tip: [number, number]; width: number; angle: number; phase: number };
const cafe: Leaf[] = [
  { base:[1519,491], tip:[1452,448], width:13, angle:.034, phase:.4 },
  { base:[1520,491], tip:[1525,426], width:12, angle:.029, phase:1.8 },
  { base:[1553,517], tip:[1591,447], width:14, angle:.027, phase:2.6 },
  { base:[1520,497], tip:[1452,513], width:10, angle:.035, phase:3.5 },
  { base:[1562,530], tip:[1505,513], width:12, angle:.030, phase:4.4 },
  { base:[1568,541], tip:[1506,541], width:10, angle:.033, phase:5.8 },
  { base:[1617,529], tip:[1619,445], width:13, angle:.024, phase:2.0 },
  { base:[1612,533], tip:[1567,514], width:11, angle:.030, phase:4.9 },
];
const terrace: Leaf[] = [
  { base:[612,210], tip:[626,181], width:6, angle:.038, phase:.3 },
  { base:[630,214], tip:[665,232], width:6, angle:.032, phase:1.4 },
  { base:[648,220], tip:[677,219], width:6, angle:.035, phase:2.2 },
  { base:[737,126], tip:[745,155], width:6, angle:.040, phase:3.7 },
  { base:[754,105], tip:[783,110], width:6, angle:.034, phase:4.5 },
  { base:[818,81], tip:[842,98], width:6, angle:.038, phase:5.1 },
  { base:[853,97], tip:[869,123], width:6, angle:.034, phase:1.1 },
  { base:[1085,22], tip:[1078,49], width:6, angle:.036, phase:2.8 },
  { base:[1320,47], tip:[1347,72], width:7, angle:.036, phase:3.3 },
  { base:[1370,85], tip:[1390,109], width:6, angle:.038, phase:4.2 },
  { base:[1398,168], tip:[1390,191], width:6, angle:.033, phase:5.5 },
  // Hanging foliage sits beside, never over, the stone urns and white flowers.
  { base:[1350,341], tip:[1340,400], width:8, angle:.023, phase:.8 },
  { base:[1367,350], tip:[1361,418], width:8, angle:.021, phase:2.4 },
  { base:[1340,350], tip:[1332,385], width:7, angle:.028, phase:4.0 },
  { base:[530,341], tip:[553,418], width:9, angle:.020, phase:1.3 },
  { base:[546,340], tip:[571,397], width:9, angle:.024, phase:3.1 },
  { base:[524,365], tip:[529,433], width:7, angle:.022, phase:5.0 },
];
const n = (value: number) => Number.isInteger(value) ? `${value}.0` : String(value);
function calls(leaves: Leaf[]) {
  return leaves.map(leaf => `result = overLeaf(result, leafLayer(p, original, vec2(${leaf.base.map(n)}), vec2(${leaf.tip.map(n)}), ${n(leaf.width)}, ${n(leaf.angle)}, ${n(leaf.phase)}));`).join("\n");
}

export const FOLIAGE_SHADER = `
float leafSilhouette(vec2 p, vec2 base, vec2 tip, float width) {
  vec2 axis=tip-base;
  float along=dot(p-base,axis)/dot(axis,axis);
  if(along<=0.0 || along>=1.0) return 0.0;
  float radius=width*pow(sin(along*3.14159265),.72);
  float side=abs((p.x-base.x)*axis.y-(p.y-base.y)*axis.x)/length(axis);
  // A one-source-pixel antialiased boundary, not a blurred feathered overlay.
  return 1.0-smoothstep(max(0.0,radius-.55),radius+.55,side);
}
float leafMatte(vec3 c) {
  return smoothstep(.008,.04,min(c.g-c.b-.012,c.g-c.r+.16));
}
vec4 leafLayer(vec2 p, vec3 original, vec2 base, vec2 tip, float width, float amplitude, float phase) {
  // Each leaf is an affine, shape-preserving rotation around a fixed petiole.
  float angle=amplitude*(sin(uTime*.91+phase)+.18*sin(uTime*1.37+phase*1.71));
  float c=cos(angle), s=sin(angle);
  vec2 q=base+mat2(c,-s,s,c)*(p-base);
  float before=leafSilhouette(p,base,tip,width);
  float after=leafSilhouette(q,base,tip,width);
  if(max(before,after)<=0.0) return vec4(0.0);
  vec3 moved=texture2D(uPhoto,q/PHOTO).rgb;
  // Opaque leaf interiors replace the old position; only the fine edge blends.
  // Sampling vacated pixels from the same small rotation prevents double leaves.
  float alpha=max(before*leafMatte(original),after*leafMatte(moved));
  return vec4(moved*alpha,alpha);
}
vec4 overLeaf(vec4 below, vec4 above) { return above+below*(1.0-above.a); }
vec4 foliageAt(vec2 p, vec3 original) {
  vec4 result=vec4(0.0);
  if(uCafe>.5) { ${calls(cafe)} }
  else { ${calls(terrace)} }
  return result;
}
`;
