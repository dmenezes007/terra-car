import * as T from 'three';

type Triple = [number,number,number];

function oval(parent:T.Object3D, rgb:string, at:Triple, dimensions:Triple) {
  const shape=new T.Mesh(new T.SphereGeometry(1,28,18),
    new T.MeshStandardMaterial({color:rgb,roughness:.38,metalness:.14}));
  shape.position.set(...at);
  shape.scale.set(...dimensions);
  parent.add(shape);
  return shape;
}

function eye(parent:T.Object3D,x:number,y:number,z:number,size:number){
  for(const side of [-1,1]){
    oval(parent,'#d7b974',[x,y,side*z],[size,size,size]);
    oval(parent,'#061223',[x,y,side*(z+size*.28)],[size*.88,size*.88,size]);
    oval(parent,'#ffffff',[x-size*.29,y+size*.33,side*(z+size*1.22)],[size*.21,size*.21,size*.14]);
  }
}

// Smooth longitudinal profiles. The local coordinates drive the iridescent
// barb and scale pattern so it follows the body through every turn.
function skin(material:T.MeshStandardMaterial, bird:boolean){
  material.customProgramCacheKey=()=>bird?'plumage':'scales';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlocalPos=position;'
    );
    shader.fragmentShader='varying vec3 localPos;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `
        #include <color_fragment>
        vec2 uv=localPos.xy;
        ${bird ? `
          float throat=smoothstep(.10,.19,-uv.x+.28*uv.y);
          float hood=smoothstep(.05,.21,uv.y);
          vec3 color=mix(vec3(.012,.19,.116),vec3(.017,.044,.24),throat);
          color=mix(color,vec3(.008,.25,.24),hood);
          float breast=1.-smoothstep(-.12,.09,uv.y+.32*uv.x);
          diffuseColor.rgb=color*(1.-.52*breast);
          uv=mat2(.91,.41,-.41,.91)*uv*vec2(58.,102.);
        ` : `
          float gill=abs(length((uv-vec2(-.91,.09))*vec2(1.,.43))-.50);
          diffuseColor.rgb*=1.-.45*exp(-gill*84.);
          diffuseColor.rgb*=1.-.88*step(uv.x,-.84)*exp(-abs(uv.y+.16)*60.);
          uv*=vec2(22.,8.);
        `}
        uv.x+=.5*mod(floor(uv.y),2.);
        float speck=fract(sin(dot(floor(uv),vec2(17.13,83.4)))*4713.);
        float glint=smoothstep(.32,.54,length(fract(uv)-.5));
        float detail=1.-smoothstep(.25,.98,fwidth(uv.x));
        diffuseColor.rgb*=1.+detail*(.53*speck-.38*glint-.13);
        diffuseColor.rgb+=detail*glint*speck*vec3(.025,.09,.09);
      `
    );
  };
}

function plumage(){
  // x position, centreline and radius
  const profile=new T.CatmullRomCurve3([
    [-.36,.115,.001],[-.331,.13,.072],[-.263,.144,.122],[-.172,.129,.14],
    [-.087,.077,.136],[.013,.011,.158],[.112,-.031,.145],[.236,-.091,.087],[.39,-.154,.018],
  ].map(p=>new T.Vector3(...p)));
  const points=[], indices=[];
  for(let i=0;i<=52;i++){
    const {x,y,z}=profile.getPoint(i/52);
    for(let j=0;j<36;j++){
      const a=j*Math.PI/18;
      points.push(x,y+z*Math.cos(a),z*.92*Math.sin(a));
      const k=i*36+j, next=i*36+(j+1)%36;
      if(i) indices.push(k-36,next-36,k,k,next-36,next);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({roughness:.59,metalness:.21});
  skin(mat,true);
  return new T.Mesh(geometry,mat);
}

// A swallow-tailed hummingbird. The primary feathers pivot with the wing.
export function hummingbird(){
  const group=new T.Group();
  group.add(plumage());
  const bill=new T.Mesh(new T.ConeGeometry(.023,.39,16),new T.MeshStandardMaterial({color:'#14202a'}));
  bill.position.set(-.53,.116,0);
  bill.rotation.z=1.54;
  group.add(bill);
  eye(group,-.244,.151,.111,.026);
  const wings=[];
  for(const side of [-1,1]){
    const tail=oval(group,'#152952',[.45,-.205,side*.082],[.34,.045,.034]);
    tail.rotation.set(0,-side*.26,-.44);
    const wing=new T.Group();
    wing.position.set(-.035,.045,.091*side);
    group.add(wing);
    wings.push(wing);
    for(let i=0;i<11;i++){
      const length=.46-.015*i;
      const angle=.13+i*.088;
      const feather=oval(wing,i<5?'#193351':'#226467',
        [length*Math.sin(angle),0,side*length*Math.cos(angle)],[.048,.014,length]);
      feather.rotation.y=side*angle;
      feather.material.roughness=.68;
      feather.material.transparent=true;
      feather.material.opacity=.84;
    }
    oval(wing,'#118e80',[.107,.005,.178*side],[.13,.041,.245]).rotation.y=side*.46;
  }
  return {group, wings};
}

// Cardinal tetra with a continuous tapered body and a forked caudal fin.
export function tetra(){
  const group=new T.Group();
  const body=oval(group,'#ffffff',[0,0,0],[.51,.157,.127]);
  const positions=body.geometry.attributes.position;
  const colors=[];
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i);
    const radius=1-.52*x-.24*x*x;
    positions.setXYZ(i,x,y*radius,positions.getZ(i)*radius);
    const c=new T.Color(y>.32?'#315861':y>-.06?'#37edff':y>-.76?'#ff4839':'#ffddac');
    colors.push(c.r,c.g,c.b);
  }
  body.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  body.geometry.computeVertexNormals();
  body.material.vertexColors=true;
  body.material.metalness=.32;
  skin(body.material,false);
  eye(group,-.363,.033,.096,.04);
  const tail=new T.Group();
  tail.position.x=.44;
  group.add(tail);
  for(const sign of [-1,1]){
    for(let i=0;i<7;i++){
      const angle=sign*(.14+i*.112);
      const ray=oval(tail,'#ec7055',[.115*Math.cos(angle),.115*Math.sin(angle),0],[.135,.016,.009]);
      ray.rotation.z=angle;
      ray.material.transparent=true;
      ray.material.opacity=.56;
    }
    const fin=oval(group,'#88d5d2',[.09,.14*sign,0],[.105,.036,.011]);
    fin.rotation.z=.48*sign;
    fin.material.transparent=true;
    fin.material.opacity=.59;
  }
  return {group,tail};
}

export class Wildlife {
  scene=new T.Scene();
  camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
  bird=hummingbird();
  fish=[tetra(),tetra(),tetra()];
  constructor(){
    this.camera.position.z=5;
    const key=new T.DirectionalLight(0xfff6dc,3.2);
    key.position.set(-3,5,3);
    const rim=new T.DirectionalLight(0x8eefff,4);
    rim.position.set(2,3,-3);
    this.scene.add(key,rim,new T.HemisphereLight(0xe7ffff,0x407678,1.65),
      this.bird.group,...this.fish.map(f=>f.group));
  }
  draw(renderer:T.WebGLRenderer,t:number,time:number,aspect:number){
    const bird=t>.297 && t<.446;
    const fish=t>.515 && t<.591;
    if(!bird && !fish) return;
    this.camera.left=-aspect;
    this.camera.right=aspect;
    this.camera.updateProjectionMatrix();
    const mobile=aspect<.94;
    this.bird.group.visible=bird;
    if(bird){
      const u=(t-.297)/.149;
      const scale=Math.sin(u*Math.PI)*(mobile?.83:1.06);
      const {group,wings}=this.bird;
      group.scale.setScalar(scale*Math.min(1,aspect*1.28));
      group.position.set(aspect*((mobile?0:.42)+.69*(.52-u)),(mobile?.34:.03)+.08*Math.sin(7*u)+.015*Math.sin(4*time),0);
      group.rotation.y=.35+.6*(u-.5);
      wings.forEach((wing,i)=>{
        wing.rotation.x=(i===0?1:-1)*(.38+.9*Math.sin(19*time+u*29));
        wing.rotation.z=.32;
      });
    }
    this.fish.forEach(({group,tail},i)=>{
      group.visible=fish;
      if(!fish) return;
      const u=(t-.515)/.076;
      const fade=T.MathUtils.smoothstep(u,0,.26)*(1-T.MathUtils.smoothstep(u,.69,1));
      group.scale.setScalar(fade*(i===0?1.03:.38)*Math.min(1,aspect));
      group.position.set(aspect*((mobile?0:-.4)+(.5-u)*1.94+(i===1?.31:i===2?-.32:0)),
        (mobile?.32:0)+(i===1?.28:i===2?-.3:.02)+.043*Math.sin(2*time+i),-i);
      group.rotation.y=.18*Math.sin(4*time+i+u*13);
      tail.rotation.y=.69*Math.sin(time*7+i+u*27);
    });
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(this.scene,this.camera);
    renderer.autoClear=true;
  }
}
