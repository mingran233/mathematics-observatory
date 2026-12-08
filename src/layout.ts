// Positions depend only on the permanent ID and primary field, never on filter order.
function hash(value:string){
  let result=2166136261;
  for(const char of value)result=Math.imul(result ^ char.charCodeAt(0),16777619);
  return result>>>0;
}
export function fieldCenters(count:number){
  return Array.from({length:count},(_,i)=>{
    const z=1-2*(i+.5)/count,theta=i*2.39996,r=160*Math.sqrt(1-z*z);
    return [r*Math.cos(theta),145*z,r*Math.sin(theta)];
  });
}
export function nodePosition(id:string,center:number[]){
  const theta=hash(id)*2.39996,z=1-2*(hash("y"+id)%10000)/10000;
  const radius=17+18*(hash("r"+id)%8192)/8192,r=radius*Math.sqrt(1-z*z);
  return {fx:center[0]+Math.cos(theta)*r,fy:center[1]+radius*z,fz:center[2]+Math.sin(theta)*r};
}
