import { Wildlife } from './fauna';
import { WaterPass } from './WaterPass';
import * as T from 'three';
import type { BiomePreset, QualityProfile } from '../../state/AppStateContext';
import { BIOME_PRESETS, evaluateNarrativeTimeline, PARCEL_LAYERS, type ParcelLayerInfo } from '../timeline/narrativeTimeline';
import { cloudShader, elevation, river, terrainShader, vertexShader } from './landscape';

export class TerritorialSceneEngine {
  private renderer = new T.WebGLRenderer({ antialias: false, alpha: false });
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(55, 1, .08, 1600);
  private fog = new T.FogExp2(0xcce0e6);
  private noise = new Uint8Array(256*256);
  private grain = new T.DataTexture(this.noise,256,256,T.RedFormat);
  private wildlife=new Wildlife();
  private water=new WaterPass(this.grain);
  private uniforms = {
    grain: { value: this.grain }, clockTime: { value: 0 }, reveal: { value: 0 },
    layer: { value: 0 }, mist: { value: 1 }, haze: { value: 0 },
    palette: { value: new T.Vector3() },
  };
  private clouds: T.Mesh;
  private trees: T.InstancedMesh<T.BufferGeometry,T.MeshLambertMaterial>;
  private leaves: T.InstancedMesh<T.BufferGeometry,T.MeshLambertMaterial>;
  private target = 0;
  private progress = 0;
  private last = 0;
  private resolution = 1;
  private frame = 0;
  private seed = 731;
  private random = () => (this.seed = Math.imul(this.seed, 16807) >>> 0) / 4294967296;

  constructor(private mount: HTMLElement, private quality: QualityProfile, biome: BiomePreset,
    private hooks: { onContextLost: () => void }) {
    const light = quality === 'light' || mount.clientWidth < 768;
    const rand = this.random;
    for (let i=0; i<65536; i++) this.noise[i] = rand()*256;
    this.grain.wrapS = this.grain.wrapT = T.RepeatWrapping;
    this.grain.minFilter = this.grain.magFilter = T.LinearFilter;
    this.grain.needsUpdate = true;
    this.scene.background = this.fog.color;
    this.scene.fog = this.fog;
    const segments = light ? 224 : 448;
    const plane = new T.PlaneGeometry(1600,1600,segments,segments).rotateX(-Math.PI/2);
    const pos = plane.attributes.position;
    // Concentrate vertices along the flight corridor.
    for(let i=0;i<pos.count;i++){
      const curve = (v:number) => v*(.17+.83*(v/800)**2);
      const x=curve(pos.getX(i)), z=curve(pos.getZ(i));
      pos.setXYZ(i,x,elevation(x,z),z);
    }
    const uniforms = this.uniforms;
    this.scene.add(new T.Mesh(plane,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:terrainShader})));
    this.clouds = new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
      uniforms,vertexShader,fragmentShader:cloudShader,transparent:true,side:T.BackSide,depthTest:false,depthWrite:false,
    }));
    this.clouds.renderOrder=5;
    this.scene.add(this.clouds);
    const sun = new T.DirectionalLight(0xffedbe,2.65);
    sun.position.set(6,8,-4);
    this.scene.add(sun,new T.HemisphereLight(0xffffef,0x385444,1.48));

    const count = light ? 850 : 2100;
    const crown = new T.IcosahedronGeometry(1,light ? 0 : 1);
    const points = crown.attributes.position;
    for(let i=0;i<points.count;i++){
      const v = new T.Vector3().fromBufferAttribute(points,i);
      v.multiplyScalar(1+.14*Math.sin(v.x*17+v.y*8+v.z*31));
      points.setXYZ(i,v.x,v.y,v.z);
    }
    // Keep radial normals across facets, adding finer leaf shadows in the shader.
    const material = () => new T.MeshLambertMaterial({transparent:true,side:T.FrontSide});
    this.trees=new T.InstancedMesh(crown,material(),count*5);
    this.trees.material.onBeforeCompile = shader => {
      shader.uniforms.grain = uniforms.grain;
      shader.vertexShader = 'varying vec3 canopy;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n canopy=(instanceMatrix * vec4(transformed,1.)).xyz;'
      );
      shader.fragmentShader = 'uniform sampler2D grain; varying vec3 canopy;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec2 branch = canopy.xz + canopy.y * vec2(.43,.81);
          vec2 side = canopy.xy - canopy.z * vec2(.81,.43);
          float cluster = texture2D(grain,branch*.029).r;
          float blades = texture2D(grain,branch*vec2(.14,.22)).r;
          float detail = texture2D(grain,side*.12).r;
          float dappling = smoothstep(.29,.82,cluster*.42+blades*.25+detail*.33);
          diffuseColor.rgb *= .38+dappling*1.6;
          diffuseColor.rgb += vec3(.13,.16,.025)*pow(dappling,5.);
        `);
    };
    const leaf=new T.OctahedronGeometry(1);
    this.leaves=new T.InstancedMesh(leaf,material(),light?12000:42000);
    const obj=new T.Object3D();
    const color=new T.Color();
    let buds=0;
    for(let i=0;i<count;i++){
      const near=i<320;
      const z=near ? rand()*48-20 : rand()*305-185;
      const x=river(z)+(rand()<.5?-1:1)*(4.6+rand()*(near?12:10+5*Math.sin(z*.18)));
      const y=elevation(x,z)+1.65+rand()*1.5;
      const size=.75+rand()*.85;
      const hue=.19+rand()*.13;
      for(let j=0;j<5;j++){
        const angle=j*1.57;
        const r=j===0 ? size : size*(.42+.33*rand());
        obj.position.set(x+(j?Math.cos(angle)*size*.72:0), y-(j?.45:0), z+(j?Math.sin(angle)*size*.72:0));
        obj.rotation.set(rand(),angle,rand());
        obj.scale.set(r,r*.89,r);
        obj.updateMatrix();
        this.trees.setMatrixAt(i*5+j,obj.matrix);
        this.trees.setColorAt(i*5+j,color.setHSL(hue,.5,.055+rand()*.11));
        if(!near) continue;
        const center=obj.position.clone();
        for(let k=0;k<(light?7:26);k++){
          obj.position.setFromSphericalCoords(r*1.08,Math.acos(rand()*2-1),rand()*Math.PI*2).add(center);
          obj.rotation.set(rand(),rand()*6,rand()-.5);
          obj.scale.set(.09+rand()*.15,.017,.065);
          obj.updateMatrix();
          this.leaves.setMatrixAt(buds,obj.matrix);
          this.leaves.setColorAt(buds++,color.setHSL(hue-.035,.61,.075+rand()*.21));
        }
      }
    }
    this.leaves.count=buds;
    this.scene.add(this.trees,this.leaves);
    this.setBiomePreset(biome);
    mount.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost',hooks.onContextLost);
    window.addEventListener('resize',this.resize);
    this.resize();
    this.frame=requestAnimationFrame(this.draw);
  }

  setTargetProgress(t:number){ this.target=t; }
  setIsolatedLayer(id:ParcelLayerInfo['id']|null){
    this.uniforms.layer.value=PARCEL_LAYERS.findIndex(l=>l.id===id)+1;
  }
  setBiomePreset(id:BiomePreset){
    const preset=BIOME_PRESETS[id];
    const tint=new T.Color(preset.terrainMid).convertLinearToSRGB();
    this.uniforms.palette.value.set(.66+tint.r,.59+tint.g,.66+tint.b);
    this.trees.material.color.set(preset.foliageTip).lerp(new T.Color('white'),.58);
  }
  private resize=()=>{
    const w=this.mount.clientWidth||1,h=this.mount.clientHeight||1;
    this.camera.aspect=w/h;
    const budget=this.quality==='high'?3000000:this.quality==='light'?480000:1450000;
    this.renderer.setPixelRatio(this.resolution*Math.min(devicePixelRatio,Math.sqrt(budget/(w*h))));
    this.renderer.setSize(w,h);
  };
  private draw=(ms:number)=>{
    this.frame=requestAnimationFrame(this.draw);
    const dt=(ms-this.last)/1000;
    if(dt<1/31 && this.target===this.progress) return;
    if (this.last && dt>.09 && dt<2 && this.resolution>.6 && this.quality!=='high') {
      this.resolution*=.8;
      this.resize();
    }
    this.progress=this.last?T.MathUtils.damp(this.progress,this.target,19,dt):this.target;
    if(Math.abs(this.target-this.progress)<.00005) this.progress=this.target;
    this.last=ms;
    const s=evaluateNarrativeTimeline(this.progress,this.camera.aspect<.9);
    this.camera.position.set(...s.cameraPos);
    this.camera.lookAt(...s.cameraTarget);
    this.camera.fov=s.cameraFov;
    this.camera.updateProjectionMatrix();
    this.fog.density=this.uniforms.haze.value=s.fogDensity;
    this.uniforms.clockTime.value=ms*.001;
    this.uniforms.mist.value=s.mistOpacity;
    this.uniforms.reveal.value=s.boundaryReveal;
    this.clouds.visible=s.mistOpacity>0;
    this.clouds.position.copy(this.camera.position);
    this.trees.material.opacity=1-.88*s.boundaryReveal;
    this.leaves.material.opacity=1-T.MathUtils.smoothstep(s.cameraPos[1],12,28);
    this.leaves.visible=this.leaves.material.opacity>0;
    this.leaves.position.x=.045*Math.sin(ms*.0018);
    if (this.progress >= .845) return;
    this.water.draw(this.renderer,this.scene,this.camera,this.progress,ms*.001);
    this.wildlife.draw(this.renderer,this.progress,ms*.001,this.camera.aspect);
  };
  dispose(){
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize',this.resize);
    this.renderer.domElement.removeEventListener('webglcontextlost',this.hooks.onContextLost);
    this.water.target.dispose();
    for(const scene of [this.scene,this.wildlife.scene,this.water.scene]) scene.traverse(m=>{
      if(m instanceof T.Mesh){
        m.geometry.dispose();
        m.material.dispose();
        if(m instanceof T.InstancedMesh) m.dispose();
      }
    });
    this.grain.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
