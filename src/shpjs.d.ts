declare module 'shpjs' {
  export default function shp(input:Record<string,Uint8Array>):Promise<GeoJSON.FeatureCollection>;
}
