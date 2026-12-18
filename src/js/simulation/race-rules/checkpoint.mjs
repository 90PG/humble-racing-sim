function crossesGate({p,t,r},previousX,previousZ,position,halfWidth){
  const x0=previousX-p.x,z0=previousZ-p.z,x1=position.x-p.x,z1=position.z-p.z;
  const before=x0*t.x+z0*t.z,after=x1*t.x+z1*t.z;
  if(before>0||after<0||after<=before)return false;
  const fraction=-before/(after-before);
  return Math.abs((x0+(x1-x0)*fraction)*r.x+(z0+(z1-z0)*fraction)*r.z)<=halfWidth;
}

export { crossesGate };
