import * as T from 'three';

// Sample the live landscape for refraction and focus transitions. Coordinates
// are in units of viewport height to keep the meniscus round on narrow screens.
const fragmentShader = `
uniform sampler2D image, grain;
uniform float t, aspect, time;
varying vec2 uv0;
float noise(vec2 p){ return texture2D(grain,p/256.).r; }
float band(float a,float b,float c,float d,float x){
  return smoothstep(a,b,x)*(1.-smoothstep(c,d,x));
}
vec3 lens(vec3 base,vec2 uv,vec2 delta,float size){
  vec2 q=delta/max(.0001,size);
  q.x*=1.+.55*max(0.,q.y);
  float r=length(q);
  if(r>=1.) return base;
  vec3 normal=vec3(q,sqrt(1.-r*r));
  vec2 bend=normal.xy*(.8+normal.z)*size/vec2(aspect,1.);
  vec3 inner=texture2D(image,clamp(uv-bend,0.,1.)).rgb;
  inner=mix(inner,base,.24)*vec3(.81,.95,1.);
  float shine=pow(max(0.,dot(normal,normalize(vec3(-.48,.62,.59)))),42.);
  float rim=pow(1.-normal.z,1.8);
  inner*=1.-.55*smoothstep(.65,.95,r);
  inner+=.68*rim+shine+.46*exp(-75.*pow(abs(r-.78),2.))*max(0.,-q.y);
  return mix(base,inner,1.-smoothstep(.966,1.,r));
}
vec3 macroLeaf(vec3 base,vec2 p,float u){
  // Convex lamina, midrib, secondary veins and dew at three scales.
  vec2 v=mat2(.93,.37,-.37,.93)*p;
  v.x+=.61-u*.94;
  v.y+=.15+.06*sin(v.x*4.);
  float width=.34*sqrt(max(0.,1.-v.x*v.x/.64));
  float edge=width-abs(v.y);
  if(edge<0.) return base;
  float lateral=abs(fract((v.x-abs(v.y)*.92+.25*v.y*v.y)*7.)-.5);
  float rib=exp(-abs(v.y)*149.)+.44*exp(-lateral*39.);
  float cells=noise(v*169.)*.14+noise(v*41.)*.16;
  float light=.52+.22*sin(v.x*4.)+.16*cos(v.y*14.)+.11*cos(lateral*5.);
  vec3 leaf=mix(vec3(.013,.147,.08),vec3(.48,.79,.19),light*.63+cells-.2);
  leaf+=vec3(.36,.39,.13)*rib+vec3(.17,.22,.035)*exp(-edge*220.);
  for(int i=0;i<3;i++){
    vec2 grid=v*(12.+float(i)*19.);
    float seed=noise(floor(grid)*9.);
    vec2 q=(fract(grid)-.36-.22*seed)/(.036+.16*seed);
    float r=length(q);
    if(seed>.59 && r<1.){
      leaf*=.51+.56*r;
      leaf+=.65*exp(-dot(q-vec2(-.35,.49),q-vec2(-.35,.49))*19.)+.21*max(0.,-q.y);
    }
  }
  return mix(base,leaf,smoothstep(0.,.006,edge));
}
void main(){
  vec2 uv=uv0;
  bool mobile=aspect<.94;
  vec2 focal=mobile?vec2(.5,.67):vec2(t<.29?.69:.30,.54);
  vec2 p=(uv-focal)*vec2(aspect,1.);
  vec3 c=texture2D(image,uv).rgb;
  if(t<.16){
    float growth=.055+.06*smoothstep(0.,.09,t);
    float fall=smoothstep(.09,.16,t);
    vec2 d=p+vec2(.14*fall,.84*fall*fall-.012*sin(time*1.6));
    c=lens(c,uv,d,growth*(1.-fall));
  }
  float focus=band(.305,.36,.505,.53,t);
  if(focus>0.){
    vec3 blur=vec3(0.);
    for(int i=0;i<12;i++){
      float a=float(i)*2.4;
      blur+=texture2D(image,uv+vec2(cos(a)/aspect,sin(a))*.011*sqrt(float(i))).rgb;
    }
    c=mix(c,blur/12.,focus*(.61+.32*smoothstep(.415,.45,t)));
  }
  float leaf=band(.421,.451,.487,.51,t);
  if(leaf>0.){
    float u=smoothstep(.425,.493,t);
    vec2 local=p/(mobile?.67:1.);
    local.y-=smoothstep(.483,.512,t)*.62;
    c=mix(c,macroLeaf(c,local,u),leaf);
    vec2 delta=local-vec2(-.16+.24*u,.14-.18*u-.55*smoothstep(.484,.513,t));
    c=lens(c,uv,delta,.078*leaf);
  }
  float immersion=band(.49,.527,.573,.608,t);
  if(immersion>0.){
    float wave=noise(vec2(p.x*11.+time*.38,p.y*97.+time));
    float line=immersion*1.28-.12+.016*sin(uv.x*26.+time)+.028*wave;
    float depth=line-uv.y;
    float radius=length(vec2(p.x,p.y*2.));
    float ring=sin(68.*radius-163.*immersion)*exp(-9.*abs(radius-immersion*.91));
    float shimmer=noise(vec2(p.x*28.,p.y*134.+time*2.));
    vec3 reflected=texture2D(image,vec2(uv.x,1.-uv.y+.035*wave)).rgb;
    vec3 surface=mix(reflected,vec3(.16,.5,.52),.57)+.21*ring+.28*pow(shimmer,6.);
    c=mix(c,surface,smoothstep(.49,.508,t)*(1.-smoothstep(.59,.61,t)));
    if(depth>-.04){
      float shaft=uv.x*aspect+.38*depth+.011*sin(time*.8);
      float rays=noise(vec2(shaft*19.,time*.12))*.6+noise(vec2(shaft*57.,1.))*.4;
      float glow=exp(-max(0.,depth)*1.94);
      vec3 water=mix(vec3(.006,.073,.128),vec3(.08,.55,.58),glow);
      water+=vec3(.48,.86,.79)*rays*rays*glow;
      water+=vec3(.7,.93,1.)*pow(shimmer,4.)*exp(-abs(depth)*6.);
      for(int i=0;i<3;i++){
        vec2 g=p*(13.+float(i)*14.)+vec2(.2*sin(time),-time*(.23+float(i)*.13));
        float seed=noise(floor(g)*7.);
        float dist=length(fract(g)-vec2(.26+.48*seed,.51));
        water+=step(.85,seed)*.33*exp(-abs(dist-.049)*64.);
      }
      c=mix(c,water,smoothstep(-.036,.012,depth));
      c+=.42*exp(-abs(depth)*104.);
    }
  }
  gl_FragColor=vec4(c,1.);
}`;

export class WaterPass {
  target=new T.WebGLRenderTarget(1,1);
  camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  scene=new T.Scene();
  constructor(grain:T.Texture){
    const material=new T.ShaderMaterial({
      uniforms:{image:{value:this.target.texture},grain:{value:grain},t:{value:0},aspect:{value:1},time:{value:0}},
      vertexShader:`varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader,depthTest:false,depthWrite:false,
    });
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
    this.uniforms=material.uniforms;
  }
  private uniforms:Record<string,T.IUniform>;
  draw(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,t:number,time:number){
    if(t>=.16 && (t<=.305 || t>=.608)){
      renderer.render(scene,camera);
      return;
    }
    this.target.setSize(renderer.domElement.width,renderer.domElement.height);
    renderer.setRenderTarget(this.target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    this.uniforms.t.value=t;
    this.uniforms.aspect.value=camera.aspect;
    this.uniforms.time.value=time;
    renderer.render(this.scene,this.camera);
  }
}
