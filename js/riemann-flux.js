// Численные потоки для одномерных уравнений Эйлера (§15–§20 курса разностных схем).
// Вход: (rL,uL,pL, rR,uR,pR, gamma, opts), выход: [поток массы, импульса, энергии].
// opts.mode: roe — 'hh' | 'none'; osher — 'P' | 'O'; hll, hllc — 'E' | 'D'.
(function(){
'use strict';
function phys(r,u,p,g){ return [r*u, r*u*u+p, u*(g*p/(g-1)+0.5*r*u*u)]; }
function cons(r,u,p,g){ return [r, r*u, p/(g-1)+0.5*r*u*u]; }
// Средние Роу (17.8)
function roeAverage(rL,uL,pL,rR,uR,pR,g){
  var a=Math.sqrt(rL), b=Math.sqrt(rR);
  var HL=g/(g-1)*pL/rL+0.5*uL*uL, HR=g/(g-1)*pR/rR+0.5*uR*uR;
  var u=(a*uL+b*uR)/(a+b), H=(a*HL+b*HR)/(a+b);
  return {r:a*b, u:u, H:H, a:Math.sqrt((g-1)*(H-0.5*u*u))};
}
function godunov(rL,uL,pL,rR,uR,pR,g){
  var s=window.GDI.exactRiemann(rL,uL,pL,rR,uR,pR,g,0);
  return phys(s.rho,s.u,s.p,g);
}
// Роу: поток (17.12), поправка (17.13)
function roe(rL,uL,pL,rR,uR,pR,g,o){
  var m=roeAverage(rL,uL,pL,rR,uR,pR,g), u=m.u, a=m.a, H=m.H;
  var dr=rR-rL, du=uR-uL, dp=pR-pL;
  var al=[(dp-m.r*a*du)/(2*a*a), dr-dp/(a*a), (dp+m.r*a*du)/(2*a*a)];
  var K=[[1,u-a,H-u*a],[1,u,0.5*u*u],[1,u+a,H+u*a]], lam=[Math.abs(u-a),Math.abs(u),Math.abs(u+a)];
  if (!o || o.mode!=='none'){
    var aL=Math.sqrt(g*pL/rL), aR=Math.sqrt(g*pR/rR);
    var fix=function(l,l0,l1){
      var d=Math.max(0,l-l0,l1-l);
      return (l1>l0 && Math.abs(l)<d) ? (l*l+d*d)/(2*d) : Math.abs(l);
    };
    lam[0]=fix(u-a,uL-aL,uR-aR); lam[2]=fix(u+a,uL+aL,uR+aR);
  }
  var A=phys(rL,uL,pL,g), B=phys(rR,uR,pR,g), F=[0,0,0];
  for (var k=0;k<3;k++) F[k]=0.5*(A[k]+B[k])-0.5*(lam[0]*al[0]*K[0][k]+lam[1]*al[1]*K[1][k]+lam[2]*al[2]*K[2][k]);
  return F;
}
// Ошер — Соломон: путь из трёх дуг, порядок P или O (§18.6–18.8)
function osher(rL,uL,pL,rR,uR,pR,g,o){
  var s=(o && o.mode==='O') ? -1 : 1;               // знак характеристики на первой дуге: u - s*a
  var z=(g-1)/(2*g), aL=Math.sqrt(g*pL/rL), aR=Math.sqrt(g*pR/rR), gp=g+1, gm=g-1;
  var q=(aL+aR-s*0.5*gm*(uR-uL))/(aL/Math.pow(pL,z)+aR/Math.pow(pR,z));
  if (!(q>0)) return [NaN,NaN,NaN];
  var ps=Math.pow(q,1/z), us=uL+s*2*aL/gm*(1-q/Math.pow(pL,z));
  var rA=rL*Math.pow(ps/pL,1/g), rB=rR*Math.pow(ps/pR,1/g), aA=Math.sqrt(g*ps/rA), aB=Math.sqrt(g*ps/rB);
  var F0=phys(rL,uL,pL,g), F1=phys(rR,uR,pR,g), FA=phys(rA,us,ps,g), FB=phys(rB,us,ps,g);
  function sonic(r,u,p,a,sg){                       // точка дуги, где u = sg*a
    var v=gm/gp*u+sg*2*a/gp, t=Math.abs(v)/a, rs=r*Math.pow(t,2/gm);
    return phys(rs,v,p*Math.pow(t,2*g/gm),g);
  }
  function arc(Fa,Fb,la,lb,S){                      // интеграл от A^- вдоль дуги (18.8)
    if (la>=0 && lb>=0) return [0,0,0];
    if (la<=0 && lb<=0) return Fb.map(function(v,k){ return v-Fa[k]; });
    var Fs=S(); return la>0 ? Fb.map(function(v,k){ return v-Fs[k]; }) : Fs.map(function(v,k){ return v-Fa[k]; });
  }
  var I1=arc(F0,FA,uL-s*aL,us-s*aA,function(){ return sonic(rL,uL,pL,aL,s); });
  var I3=arc(FB,F1,us+s*aB,uR+s*aR,function(){ return sonic(rR,uR,pR,aR,-s); });
  return F0.map(function(v,k){ return v+I1[k]+(us<0 ? FB[k]-FA[k] : 0)+I3[k]; });
}
// Скорости крайних волн: 'D' — (19.4), 'E' — (19.5)
function speeds(rL,uL,pL,rR,uR,pR,g,mode){
  var aL=Math.sqrt(g*pL/rL), aR=Math.sqrt(g*pR/rR);
  if (mode==='D') return [Math.min(uL-aL,uR-aR), Math.max(uL+aL,uR+aR)];
  var m=roeAverage(rL,uL,pL,rR,uR,pR,g);
  return [Math.min(uL-aL,m.u-m.a), Math.max(uR+aR,m.u+m.a)];
}
function hll(rL,uL,pL,rR,uR,pR,g,o){
  var S=speeds(rL,uL,pL,rR,uR,pR,g,o&&o.mode), SL=S[0], SR=S[1];
  var A=phys(rL,uL,pL,g), B=phys(rR,uR,pR,g);
  if (SL>=0) return A; if (SR<=0) return B;
  var Q=cons(rL,uL,pL,g), R=cons(rR,uR,pR,g);
  return A.map(function(v,k){ return (SR*v-SL*B[k]+SL*SR*(R[k]-Q[k]))/(SR-SL); });
}
function hllc(rL,uL,pL,rR,uR,pR,g,o){
  var S=speeds(rL,uL,pL,rR,uR,pR,g,o&&o.mode), SL=S[0], SR=S[1];
  if (SL>=0) return phys(rL,uL,pL,g); if (SR<=0) return phys(rR,uR,pR,g);
  var mL=rL*(SL-uL), mR=rR*(SR-uR), SS=(pR-pL+uL*mL-uR*mR)/(mL-mR);
  var l=SS>=0, r=l?rL:rR, u=l?uL:uR, p=l?pL:pR, s=l?SL:SR, m=l?mL:mR;
  var Q=cons(r,u,p,g), F=phys(r,u,p,g), k=m/(s-SS);
  return [F[0]+s*(k-Q[0]), F[1]+s*(k*SS-Q[1]), F[2]+s*(k*(Q[2]/r+(SS-u)*(SS+p/m))-Q[2])];
}
window.RFLUX={phys:phys, cons:cons, roeAverage:roeAverage, speeds:speeds, godunov:godunov, roe:roe, osher:osher, hll:hll, hllc:hllc};
})();
