
"use strict";

/* AllWays v2.2: local OSM paths + local terrain */

(() => {

  const $ = id => document.getElementById(id);

  const center = [36.3606715,127.3579523];
  const green = '#285C43';

  let paths=[], routes=[], homeMap, resultMap, layer, gps;
  let task, terrainError='', pathError='', revision=0;

  const distance=(a,b)=>{

    const r=Math.PI/180;

    const h=
      Math.sin((b[0]-a[0])*r/2)**2+
      Math.cos(a[0]*r)*
      Math.cos(b[0]*r)*
      Math.sin((b[1]-a[1])*r/2)**2;

    return 12742000*Math.asin(
      Math.sqrt(Math.min(1,h))
    );
  };

  // =====================================
  // Load resources
  // =====================================

  function resource(url,css=false){

    return new Promise((resolve,reject)=>{

      const e=document.createElement(
        css?'link':'script'
      );

      if(css){
        e.rel='stylesheet';
        e.href=url;
      }else{
        e.src=url;
      }

      const timer=setTimeout(()=>{
        e.remove();
        reject(Error('Resource timeout: '+url));
      },15000);

      e.onload=()=>{
        clearTimeout(timer);
        resolve();
      };

      e.onerror=()=>{
        clearTimeout(timer);
        e.remove();
        reject(Error('Resource unavailable: '+url));
      };

      document.head.append(e);

    });
  }

  let leaflet;

  function mapLibrary(){

    return leaflet ||= (async()=>{

      for(const cdn of [
        'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/',
        'https://unpkg.com/leaflet@1.9.4/dist/'
      ]){

        try{

          await resource(cdn+'leaflet.css',true);

          if(!window.L){
            await resource(cdn+'leaflet.js');
          }

          if(window.L)return;

        }catch(e){
          console.warn(e);
        }
      }

      throw Error('Map library unavailable');

    })().catch(e=>{
      leaflet=null;
      throw e;
    });
  }

  function makeMap(id){

    const m=L.map(id,{
      scrollWheelZoom:false
    }).setView(center,17);

    L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom:19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
      }
    ).addTo(m);

    return m;
  }

  // =====================================
  // Walking network and Dijkstra
  // =====================================

  function generateRoutes(paths){

    const graph=new Map();

    const add=(id,p)=>{
      if(!graph.has(id)){
        graph.set(id,{p,edges:[]});
      }
    };

    for(const w of paths){

      for(let i=1;i<w.nodes.length;i++){

        const a=w.nodes[i-1];
        const b=w.nodes[i];
        const p=w.points[i-1];
        const q=w.points[i];

        if(a===b)continue;

        add(a,p);
        add(b,q);

        const d=distance(p,q);

        if(!d)continue;

        const tags=w.tags;

        if(tags['oneway:foot']!=='-1'){

          graph.get(a).edges.push({
            to:b,d,tags
          });
        }

        if(
          !['yes','1','true']
          .includes(tags['oneway:foot'])
        ){

          graph.get(b).edges.push({
            to:a,d,tags
          });
        }
      }
    }

    if(!graph.size)return [];

    const starts=[...graph.keys()].sort(
      (a,b)=>
        distance(graph.get(a).p,center)-
        distance(graph.get(b).p,center)
    );

    let best=[];

    for(const start of starts.slice(0,30)){

      const dist=new Map([[start,0]]);
      const prev=new Map();
      const done=new Set();

      while(true){

        let u=null;
        let min=Infinity;

        for(const [k,d] of dist){

          if(!done.has(k)&&d<min){
            u=k;
            min=d;
          }
        }

        if(u===null||min>850)break;

        done.add(u);

        for(const e of graph.get(u).edges){

          const d=min+e.d;

          if(d<(dist.get(e.to)??Infinity)){

            dist.set(e.to,d);

            prev.set(e.to,{
              from:u,
              tags:e.tags
            });
          }
        }
      }

      const used=new Set();
      const out=[];

      for(const target of [150,280,430]){

        const goals=[...done]
          .filter(k=>
            dist.get(k)>=50 &&
            !used.has(k)
          )
          .sort((a,b)=>
            Math.abs(dist.get(a)-target)-
            Math.abs(dist.get(b)-target)
          );

        for(const goal of goals.slice(0,8)){

          used.add(goal);

          let k=goal;
          let points=[];
          let stairs=false;
          let known=true;

          while(k!==start){

            points.push(graph.get(k).p);

            const e=prev.get(k);

            if(!e)break;

            stairs ||=
              e.tags.highway==='steps';

            known &&=
              e.tags.steps==='no' &&
              e.tags.highway!=='steps';

            k=e.from;
          }

          if(k!==start)continue;

          points.push(graph.get(start).p);
          points.reverse();

          out.push({

            points,

            distance:dist.get(goal),

            steps:stairs
              ?true
              :known?false:null,

            description:'Mapped walking course'
          });
        }
      }

      if(out.length>best.length){
        best=out;
      }

      if(out.length>=24)break;
    }

    return best.map((r,i)=>({
      ...r,
      id:String(i+1),
      name:'Course '+(i+1)
    }));
  }

  // =====================================
  // Local data loading
  // =====================================

  function status(s){

    $('aw22-status').textContent=s;
  }

  async function data(){

    if(task)return task;

    task=(async()=>{

      pathError='';
      terrainError='';
      routes=[];

      status('Loading local walking paths...');

      try{

        const res=await fetch(
          './paths.json?v=2.2'
        );

        if(!res.ok){

          throw Error(
            'paths.json HTTP '+res.status
          );
        }

        const json=await res.json();

        paths=json.elements.map(w=>({
          ...w,
          points:w.geometry.map(
            p=>[p.lat,p.lon]
          )
        }));

        routes=generateRoutes(paths);

        if(!routes.length){

          throw Error(
            'No connected walking courses'
          );
        }

      }catch(e){

        pathError=e.message;
        status(pathError);

        return;
      }

      status('Analyzing local terrain...');

      try{

        if(!window.AllWaysSlope){

          await resource(
            './slope.js?v=2.2'
          );
        }

        routes=await window.AllWaysSlope
          .analyzeRoutes(routes);

      }catch(e){

        terrainError=e.message;
      }

      const known=routes.filter(
        r=>r.slope?.coverage>=.999
      ).length;

      status(
        `${paths.length} mapped path sections · `+
        `${routes.length} candidate courses · `+
        `${known} with complete terrain coverage`+
        (terrainError?' · '+terrainError:'')
      );

      drawHome();

    })().finally(()=>{
      task=null;
    });

    return task;
  }

  // =====================================
  // Home map
  // =====================================

  function drawHome(){

    if(!homeMap)return;

    if(layer)layer.remove();

    layer=L.layerGroup().addTo(homeMap);

    for(const w of paths){

      L.polyline(w.points,{
        color:'#718471',
        weight:4,
        opacity:.85
      }).addTo(layer);
    }
  }

  function prefs(){

    const p={};

    document.querySelectorAll('[data-pref]')
      .forEach(e=>{
        p[e.dataset.pref]=e.checked;
      });

    p.priority=document.querySelector(
      'input[name="priority"]:checked'
    )?.value||'shortest';

    return p;
  }

  // =====================================
  // User interface
  // =====================================

  function initUI(){

    const home=$('home');

    const field=home.querySelector(
      '.field-group'
    );

    for(const id of [
      'start-select',
      'destination-select'
    ]){

      $(id)?.closest('.select-wrap')
        ?.setAttribute('hidden','');

      home.querySelector(
        `label[for="${id}"]`
      )?.setAttribute('hidden','');
    }

    const panel=document.createElement(
      'section'
    );

    panel.innerHTML=`

      <h2>Yurim Park</h2>

      <p>Daejeon, South Korea</p>

      <div id="aw22-map"
        style="
          height:360px;
          border-radius:8px;
          z-index:1">
      </div>

      <div style="
        display:flex;
        gap:8px;
        margin:12px 0">

        <button class="secondary-button"
          id="aw22-gps">

          My Location

        </button>

        <button class="secondary-button"
          id="aw22-retry">

          Reload Data

        </button>

      </div>

      <p id="aw22-status" role="status">

        Loading local data...

      </p>

      <small>

        Path data: OpenStreetMap contributors
        (ODbL).
        Terrain: NGII interpolated model.

      </small>
    `;

    field.after(panel);

    $('aw22-retry').onclick=data;

    $('aw22-gps').onclick=()=>

      navigator.geolocation?.getCurrentPosition(

        p=>{

          if(!homeMap)return;

          const xy=[
            p.coords.latitude,
            p.coords.longitude
          ];

          gps?.remove();

          gps=L.circleMarker(xy,{
            radius:8,
            color:'#387ECF'
          }).addTo(homeMap);

          homeMap.setView(xy,18);
        },

        e=>status(e.message)
      );

    $('preferences')
      .querySelector('.helper-text')
      .textContent=
        'Local path and terrain data are used for route estimates.';

    home.querySelector('.notice p')
      .textContent=
        'Automatically generated walking courses, not field-verified tracks.';

    $('find-button').onclick=()=>{

      saveState();

      findRoute();
    };

    document.querySelector('.menu-about small')
      .textContent='AllWays · v2.2';
  }

  // =====================================
  // Recommendation
  // =====================================

  async function findRoute(){

    const run=++revision;

    showScreen('recommendation');

    const screen=$('recommendation');

    const box=screen.querySelector(
      '.map-placeholder'
    );

    resultMap?.remove();
    resultMap=null;

    box.style.cssText=
      'display:block;'+
      'background:transparent;'+
      'border:0;'+
      'padding:0;'+
      'text-align:left';

    screen.querySelector('.route-stats')
      .hidden=true;

    screen.querySelector('.primary-button')
      .disabled=true;

    screen.querySelector('.notice p')
      .textContent=
        'Estimated terrain grades are not accessibility certification.';

    const message=(title,body)=>{

      box.replaceChildren();

      const h=document.createElement('h2');
      const p=document.createElement('p');

      h.textContent=title;
      p.textContent=body;

      box.append(h,p);
    };

    message(
      'Analyzing routes...',
      'Reading local files.'
    );

    if(task){

      await task;

    }else if(!routes.length||terrainError){

      await data();
    }

    if(run!==revision||screen.hidden)return;

    const p=prefs();

    if(pathError||!routes.length){

      message(
        'Path data unavailable',
        pathError||'No connected courses'
      );

      return;
    }

    if(p.lowSlope&&terrainError){

      message(
        'Terrain analysis unavailable',
        terrainError
      );

      return;
    }

    const route=
      window.AllWaysSlope?.recommend(routes,p)
      ||
      (
        !window.AllWaysSlope &&
        !p.lowSlope &&
        !p.noStairs &&
        !p.avoidUneven

        ?routes.slice().sort(
          (a,b)=>a.distance-b.distance
        )[0]

        :null
      );

    if(!route){

      message(
        'No matching course',

        `${routes.length} candidates; `+
        `${routes.filter(
          r=>r.slope?.coverage>=.999
        ).length} with complete terrain coverage. `+
        'Stair-free and surface requirements need verified data.'
      );

      return;
    }

    $('route-start').textContent='Yurim Park';

    $('route-destination').textContent=
      route.name;

    box.innerHTML=`

      <h2>${route.name}</h2>

      <p>

        Automatically generated walking course
        · ${Math.round(route.distance)} m

      </p>

      <div id="aw22-result"
        style="
          height:340px;
          border-radius:8px;
          z-index:1">
      </div>

      <div id="aw22-slope"></div>
    `;

    if(route.slope){

      window.AllWaysSlope.renderPanel(
        $('aw22-slope'),
        route
      );
    }

    $('preference-summary').replaceChildren();

    for(const [k,v] of Object.entries(p)){

      if(v!==true)continue;

      const row=document.createElement('p');

      row.textContent=

        k+': '+

        (
          ['lowSlope','noStairs'].includes(k)

          ?'Evaluated (estimate / map tags)'

          :'Not evaluated'
        );

      $('preference-summary').append(row);
    }

    try{

      await mapLibrary();

      if(run!==revision||screen.hidden)return;

      resultMap=makeMap('aw22-result');

      const l=L.layerGroup().addTo(resultMap);

      if(route.slope){

        window.AllWaysSlope.drawSlope(
          l,
          route
        );

      }else{

        L.polyline(route.points,{
          color:green,
          weight:6
        }).addTo(l);
      }

      resultMap.fitBounds(
        route.points,
        {
          padding:[25,25],
          maxZoom:19
        }
      );

    }catch(e){

      $('aw22-result').textContent=e.message;
    }
  }

  // =====================================
  // Initialization
  // =====================================

  if(typeof document==='undefined'){

    globalThis.AWGenerateRoutes=generateRoutes;

    return;
  }

  initUI();

  data();

  mapLibrary().then(()=>{

    homeMap=makeMap('aw22-map');

    drawHome();

  }).catch(e=>{

    $('aw22-map').textContent=e.message;
  });

  new MutationObserver(()=>{

    if(!$('home').hidden){

      requestAnimationFrame(
        ()=>homeMap?.invalidateSize()
      );
    }

  }).observe($('home'),{

    attributes:true,

    attributeFilter:['hidden']
  });

})();
