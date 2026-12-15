
"use strict";

/* AllWays v2.0: local interpolated terrain, not measured path grade. */

(() => {
  const config = Object.freeze({
    gridSpacingM: 5,
    samplingInterval: 50,
    maxSupportDistanceM: 100
  });

  const bands = [
    {id:'gentle',name:'Gentle',color:'#43936A'},
    {id:'moderate',name:'Moderate',color:'#D0B13C'},
    {id:'sloped',name:'Sloped',color:'#D58238'},
    {id:'steep',name:'Steep',color:'#C44F4F'},
    {id:'unknown',name:'Unknown',color:'#929292'}
  ];

  let promise;

  // ========================================
  // Load terrain data
  // ========================================

  function loadTerrain(){
    if(!promise) promise=fetch('./terrain.json?v=2.0')
      .then(r=>{
        if(!r.ok) throw Error('Terrain file unavailable');
        return r.json();
      })
      .then(g=>{
        if(
          g.elevation.length!==g.width*g.height ||
          g.supportDistance.length!==g.elevation.length
        ) throw Error('Invalid terrain grid');

        return g;
      })
      .catch(e=>{
        promise=null;
        throw e;
      });

    return promise;
  }

  // ========================================
  // Bilinear elevation interpolation
  // ========================================

  function elevation(g,p){
    const x=(p[1]-g.lon0)/g.dlon;
    const y=(p[0]-g.lat0)/g.dlat;

    const i=Math.floor(x);
    const j=Math.floor(y);

    if(
      i<0 ||
      j<0 ||
      i+1>=g.width ||
      j+1>=g.height
    ) return null;

    const ids=[
      j*g.width+i,
      j*g.width+i+1,
      (j+1)*g.width+i,
      (j+1)*g.width+i+1
    ];

    const h=ids.map(k=>g.elevation[k]);
    const d=ids.map(k=>g.supportDistance[k]);

    if(
      !h.every(Number.isFinite) ||
      !d.every(Number.isFinite)
    ) return null;

    const a=x-i;
    const b=y-j;

    return {
      z:
        h[0]*(1-a)*(1-b)+
        h[1]*a*(1-b)+
        h[2]*(1-a)*b+
        h[3]*a*b,

      support:Math.max(...d)
    };
  }

  // ========================================
  // Haversine distance
  // ========================================

  function distance(a,b){
    const r=Math.PI/180;

    const h=
      Math.sin((b[0]-a[0])*r/2)**2+
      Math.cos(a[0]*r)*
      Math.cos(b[0]*r)*
      Math.sin((b[1]-a[1])*r/2)**2;

    return 12742000*Math.asin(
      Math.sqrt(Math.min(1,h))
    );
  }

  // ========================================
  // Slope classification
  // ========================================

  function classify(v){
    return bands[
      !Number.isFinite(v)?4:
      v<3?0:
      v<5?1:
      v<8?2:3
    ];
  }

  // ========================================
  // Route terrain analysis
  // ========================================

  function analyze(g,route){

    const p=route.points;
    const c=[0];

    for(let i=1;i<p.length;i++){
      c.push(
        c[i-1]+distance(p[i-1],p[i])
      );
    }

    const total=c[c.length-1];

    function at(d){

      if(d<=0)return p[0];

      if(d>=total)return p[p.length-1];

      let i=1;

      while(c[i]<d)i++;

      const t=
        (d-c[i-1])/
        (c[i]-c[i-1]);

      return p[i-1].map(
        (v,k)=>v+t*(p[i][k]-v)
      );
    }

    const n=Math.max(
      1,
      Math.floor(
        total/config.samplingInterval
      )
    );

    const profile=Array.from(
      {length:n+1},
      (_,i)=>{

        const d=total*i/n;
        const point=at(d);
        const h=elevation(g,point);

        return {
          distance:d,
          point,
          elevation:h?.z??null,
          support:h?.support??null
        };
      }
    );

    const distribution=Object.fromEntries(
      bands.map(b=>[b.id,0])
    );

    let known=0;
    let absolute=0;
    let max=0;
    let gain=0;
    let loss=0;
    let supportSum=0;

    const segments=[];

    for(let i=1;i<profile.length;i++){

      const a=profile[i-1];
      const b=profile[i];

      const len=b.distance-a.distance;

      const geometry=[
        a.point,
        ...p.filter(
          (_,k)=>
            c[k]>a.distance &&
            c[k]<b.distance
        ),
        b.point
      ];

      const checks=Array.from(
        {
          length:
            Math.max(1,Math.ceil(len/5))+1
        },
        (_,k)=>elevation(
          g,
          at(
            a.distance+
            len*k/
            Math.max(1,Math.ceil(len/5))
          )
        )
      );

      const ok=
        len>=49.99 &&
        checks.every(Boolean) &&
        Number.isFinite(a.elevation) &&
        Number.isFinite(b.elevation);

      const rise=
        ok?b.elevation-a.elevation:null;

      const grade=
        ok?Math.abs(rise)/len*100:null;

      const support=
        ok?
        Math.max(...checks.map(h=>h.support)):
        null;

      if(ok){

        known+=len;

        absolute+=Math.abs(rise);

        max=Math.max(max,grade);

        gain+=Math.max(0,rise);

        loss+=Math.max(0,-rise);

        supportSum+=len*support;
      }

      const band=classify(grade);

      distribution[band.id]+=len;

      segments.push({
        points:geometry,
        distance:len,
        grade,
        support,
        color:band.color,
        category:band.id
      });
    }

    const coverage=total?known/total:0;

    return {
      ...route,

      distance:total,

      slope:{
        distance:total,

        averageGrade:
          known?absolute/known*100:null,

        maximumGrade:
          known?max:null,

        elevationGain:
          coverage>=.999?gain:null,

        elevationLoss:
          coverage>=.999?loss:null,

        coverage,

        meanSupport:
          known?supportSum/known:null,

        profile,

        segments,

        distribution,

        confidence:
          coverage>=.999?
            'Interpolated terrain estimate':
          coverage?
            'Partial terrain estimate':
            'Insufficient data'
      }
    };
  }

  async function analyzeRoutes(routes){

    const g=await loadTerrain();

    return routes.map(
      r=>analyze(g,r)
    );
  }

  // ========================================
  // Route recommendation
  // ========================================

  function recommend(routes,p){

    const candidates=routes.filter(
      r=>
        !p.avoidUneven &&
        (!p.noStairs||r.steps===false) &&
        (
          !p.lowSlope ||
          (
            r.slope?.coverage>=.999 &&
            Number.isFinite(r.slope.averageGrade)
          )
        )
    );

    const max=Math.max(
      1,
      ...candidates.map(r=>r.distance)
    );

    function score(r){

      const s=r.slope;

      return (
        r.distance/max*
        (p.priority==='comfort'?.45:1)
      )+(
        p.lowSlope?
          3*s.averageGrade/5+
          4*s.maximumGrade/8+
          5*s.distribution.steep/
            Math.max(1,r.distance)+
          s.meanSupport/100
        :0
      );
    }

    return candidates.sort(
      (a,b)=>score(a)-score(b)
    )[0]||null;
  }

  // ========================================
  // Leaflet slope visualization
  // ========================================

  function drawSlope(layer,route,active=true){

    const w=active?8:5;

    const seg=route.slope?.segments||[
      {
        points:route.points,
        grade:null,
        color:'#929292'
      }
    ];

    seg.forEach(s=>
      L.polyline(s.points,{
        color:'#fff',
        weight:w+4,
        interactive:false
      }).addTo(layer)
    );

    seg.forEach(s=>

      L.polyline(s.points,{
        color:s.color,
        weight:w,
        dashArray:
          s.grade===null?'5 7':undefined
      })

      .addTo(layer)

      .bindTooltip(
        s.grade===null?
          'Unknown terrain grade':
          `Estimated average grade: ${s.grade.toFixed(1)}%`
      )
    );
  }

  // ========================================
  // Elevation profile and analysis panel
  // ========================================

  function renderPanel(container,route){

    const s=route.slope;

    if(!s){

      container.textContent=
        'Terrain analysis unavailable.';

      return;
    }

    const fmt=v=>
      Number.isFinite(v)?
      v.toFixed(1)+'%':
      'Unknown';

    const valid=s.profile.filter(
      p=>Number.isFinite(p.elevation)
    );

    let chart='';

    if(valid.length>=2){

      const lo=Math.min(
        ...valid.map(p=>p.elevation)
      )-1;

      const hi=Math.max(
        ...valid.map(p=>p.elevation)
      )+1;

      let d='';
      let started=false;

      for(const p of s.profile){

        if(!Number.isFinite(p.elevation)){
          started=false;
          continue;
        }

        d+=(started?' L ':' M ')+
          (
            20+300*p.distance/
            Math.max(1,s.distance)
          ).toFixed(2)+' '+
          (
            110-90*(p.elevation-lo)/(hi-lo)
          ).toFixed(2);

        started=true;
      }

      chart=`
        <svg viewBox="0 0 340 135"
          width="100%"
          role="img"
          aria-label="Estimated elevation profile">

          <path d="${d}"
            fill="none"
            stroke="#285C43"
            stroke-width="2.5"/>

          <text x="20"
            y="130"
            font-size="11">0 m</text>

          <text x="320"
            y="130"
            text-anchor="end"
            font-size="11">
            ${Math.round(s.distance)} m
          </text>

        </svg>
      `;
    }

    container.innerHTML=`

      <section style="margin:24px 0">

        <h2>Slope analysis</h2>

        <p>${s.confidence}</p>

        <dl>

          <dt>Average absolute grade</dt>
          <dd>${fmt(s.averageGrade)}</dd>

          <dt>Maximum sampled grade</dt>
          <dd>${fmt(s.maximumGrade)}</dd>

          <dt>Model coverage</dt>
          <dd>${Math.round(s.coverage*100)}%</dd>

          <dt>Mean support distance</dt>
          <dd>
            ${
              Number.isFinite(s.meanSupport)?
              s.meanSupport.toFixed(0)+' m':
              'Unknown'
            }
          </dd>

        </dl>

        <h3>Elevation profile</h3>

        ${chart}

        <div style="
          display:flex;
          height:12px;
          overflow:hidden;
          border-radius:4px">

          ${
            bands.map(b=>`
              <span style="
                background:${b.color};
                width:${
                  100*s.distribution[b.id]/
                  Math.max(1,s.distance)
                }%">
              </span>
            `).join('')
          }

        </div>

        <p>
          ${
            bands.map(b=>
              `${b.name}: ${
                Math.round(
                  100*s.distribution[b.id]/
                  Math.max(1,s.distance)
                )
              }%`
            ).join(' · ')
          }
        </p>

        <p style="font-size:12px">
          NGII 1:1,000 maps (2005–2019),
          interpolated 5 m grid;
          grades averaged over approximately 50–100 m.
          Not measured ramp grades or accessibility
          certification.
          Shade and other unverified preferences
          are not scored.
        </p>

      </section>
    `;
  }

  window.AllWaysSlope={
    analyzeRoutes,
    recommend,
    drawSlope,
    renderPanel,
    classify,
    config
  };

})();
