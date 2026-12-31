// Shared coordinates keep the rendered banks and tree placement aligned.
export const river = (z: number) => 12 * Math.sin(z * .047) + 4 * Math.sin(z * .103);
export function elevation(x: number, z: number) {
  const d = Math.max(0, Math.abs(x - river(z)) - 4);
  return (1 - Math.exp(-d * .012)) * (14 + 7 * Math.sin(x*.043 + z*.021)
    + 4 * Math.sin(z*.08) + 2 * Math.cos(x*.13-z*.09));
}

export const vertexShader = `
varying vec3 world;
void main(){
  world = (modelMatrix * vec4(position,1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
}`;

const noise = `
uniform sampler2D grain;
uniform float clockTime;
varying vec3 world;
float n(vec2 p){return texture2D(grain,(p+.5)/256.).r;}
float hills(vec2 p){
  mat2 m=mat2(1.63,1.21,-1.21,1.63);
  return .5*n(p)+.26*n(m*p)+.14*n(m*m*p)+.07*n(m*m*m*p)+.03*n(m*m*m*m*p);
}`;

export const terrainShader = noise + `
uniform float reveal, layer, haze;
uniform vec3 palette;
float show(float id){return reveal * float(layer==0. || layer==id);}
void main(){
  vec2 p=world.xz;
  float z=p.y;
  float d=abs(p.x-12.*sin(z*.047)-4.*sin(z*.103))+.42*(n(p*2.)-.5);
  vec2 q=mat2(.94,.34,-.34,.94)*p;
  vec2 grid=q/vec2(26.,19.)+.5+.15*sin(q.yx*.063);
  float seed=n(floor(grid)*13.);
  vec2 edge=abs(fract(grid)-.5);
  float border=max(edge.x,edge.y);
  float field=hills(p*.065);
  float woods=1.-smoothstep(12.,15.,d-12.*(field-.4));
  woods=max(woods,smoothstep(.64,.73,field));
  vec3 c=mix(vec3(.27,.41,.16),vec3(.85,.69,.36),seed);
  c=mix(c,vec3(.59,.32,.19),smoothstep(.8,.95,seed));
  c*=.82+.21*field+.1*n(p*3.)+.045*sin(q.x*12.+seed*3.);
  c*=1.-.36*smoothstep(.455,.49,border);
  c=mix(c,vec3(.84,.72,.54),.8*smoothstep(.486,.497,border));
  c=mix(c,vec3(.065,.21,.105)*(.55+1.1*n(p*.8)+.6*n(p*3.)),woods);
  vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
  c*=palette*(.57+.7*max(0.,dot(normal,normalize(vec3(1.,1.,-.6)))));
  c*=.65+.65*hills(p*.018);
  float water=1.-smoothstep(3.65,4.,d);
  float wave=n(vec2(p.x*1.8,p.y*12.+clockTime*1.6));
  vec3 blue=mix(vec3(.07,.31,.31),vec3(.47,.72,.76),.25+wave*.36+.25*sin(z*.13));
  c=mix(c,blue+smoothstep(.88,1.,wave)*.32,water);
  // Survey-style edges, with a clipped corner on the west side.
  vec2 lot=q-vec2(-7.,-25.);
  vec2 parcel=abs(lot)-vec2(39.,26.);
  float bound=max(max(parcel.x,parcel.y),(-lot.x-lot.y-49.)*.707);
  float stroke=max(.18,fwidth(bound)*.85);
  c=mix(c,vec3(.95,.78,.39),float(layer==1.)*show(1.)*.48);
  c=mix(c,vec3(.15,.85,1.),show(2.)*water*.85);
  c=mix(c,vec3(.37,.9,.26),show(3.)*woods*(1.-water)*.65);
  c=mix(c,vec3(.1,.98,.76),show(4.)*float(d<10.)*(1.-water)*.7);
  c=mix(c,vec3(.9,.69,.17),show(5.)*float(bound<0. && q.x< -27. && q.y< -12.)*.68);
  c*=1.-.24*show(6.)*smoothstep(0.,1.2,bound);
  c=mix(c,vec3(1.,1.,.79),show(6.)*(1.-smoothstep(stroke,stroke*2.,abs(bound))));
  float fog=length(cameraPosition-world)*haze;
  gl_FragColor=vec4(mix(c,vec3(.8,.88,.9),1.-exp(-fog*fog)),1.);
}`;

// Integrate drifting cloud density along each camera ray through a finite slab.
export const cloudShader = noise + `
uniform float mist;
void main(){
  vec3 ray=normalize(world-cameraPosition);
  float dy=max(.055,-ray.y);
  float start=max(0.,(cameraPosition.y-225.)/dy);
  float stepSize=min(16.,max(0.,(cameraPosition.y-129.)/dy-start)/12.);
  vec4 sum=vec4(0.);
  for(int i=0;i<12;i++){
    vec3 pos=cameraPosition+ray*(start+(float(i)+.5)*stepSize);
    vec2 uv=pos.xz*.012+vec2(clockTime*.006,pos.y*.007);
    float density=hills(uv)+.13*hills(uv*6.+pos.y*.018)-.36-.19*abs(pos.y-176.)/48.;
    float a=1.-exp(-max(0.,density)*stepSize*.37);
    float light=clamp((pos.y-140.)*.015+.16-density*.72+.16*ray.x,0.,1.);
    vec3 col=mix(vec3(.42,.58,.71),vec3(1.,.99,.94),light);
    sum+=vec4(col*a,a)*(1.-sum.a);
    if(sum.a>.985) break;
  }
  gl_FragColor=vec4(sum.rgb/max(.001,sum.a),sum.a*mist);
}`;
