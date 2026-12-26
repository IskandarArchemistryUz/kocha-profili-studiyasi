var e=`<div class="ws ws-c">\r
  <div class="mtabs" style="position: absolute; top: 76px; left: 50%; transform: translateX(-50%); display: flex; gap: 2px; padding: 3px; border-radius: 999px; background: rgba(236,235,232,.9); z-index: 3;">\r
    <sc-for list="{{modes}}" as="m"><button class="mtab" data-k="{{m.k}}" aria-pressed="{{m.p}}" aria-disabled="{{m.dis}}">{{m.n}}<em class="soon">{{m.soon}}</em></button></sc-for>\r
  </div>\r
  <aside class="panel" style="position: absolute; top: 76px; left: 12px; width: 262px; bottom: 12px; padding: 14px; display: flex; flex-direction: column; gap: 9px; overflow-y: auto; z-index: 2;">\r
    <div><span class="t-foot">Chorraha</span><b style="display: block; font-size: 17px;">{{title}}</b><span class="t-foot">{{sub}}</span></div>\r
    <sc-for list="{{projBtn}}" as="b"><span class="lbl">Loyihadan</span><button class="btn btn-sm btn-primary" id="ksProjGo" onClick="{{b.go}}">{{b.n}}</button><span class="t-foot" id="ksProjMsg">{{b.m}}</span></sc-for>\r
    <sc-for list="{{projNext}}" as="q"><button class="btn btn-sm" id="ksProjNext" onClick="{{q.go}}">{{q.n}}</button></sc-for>\r
    <span class="lbl">Haqiqiy chorraha · OSM</span>\r
    <div style="display: flex; gap: 6px;"><input class="input" id="ksNodeIn" style="flex: 1; min-width: 0;" placeholder="41.311, 69.279 · havola" aria-label="Chorraha koordinatasi yoki xarita havolasi" value="{{nodeQ}}" onInput="{{nodeIn}}" onKeydown="{{nodeKey}}"><button class="btn btn-sm" id="ksNodeGo" onClick="{{nodeGo}}">Topish</button></div>\r
    <span class="t-foot" id="ksNodeMsg">{{nodeMsg}}</span>\r
    <sc-for list="{{nodeSrc}}" as="x"><span class="t-foot" style="display: block;">· {{x.t}}</span></sc-for>\r
    <span class="lbl">Asosiy koʻcha · gorizontal</span>\r
    <div style="display: flex; flex-wrap: wrap; gap: 5px;"><sc-for list="{{tA}}" as="c"><button class="chipb" aria-pressed="{{c.p}}" onClick="{{c.pick}}">{{c.n}}</button></sc-for></div>\r
    <span class="lbl">Kesishuvchi koʻcha</span>\r
    <div style="display: flex; flex-wrap: wrap; gap: 5px;"><sc-for list="{{tB}}" as="c"><button class="chipb" aria-pressed="{{c.p}}" onClick="{{c.pick}}">{{c.n}}</button></sc-for></div>\r
    <span class="lbl">Chorraha shakli</span>\r
    <div style="display: flex; flex-wrap: wrap; gap: 5px;" id="ksShape"><sc-for list="{{shape}}" as="c"><button class="chipb" aria-pressed="{{c.p}}" onClick="{{c.pick}}">{{c.n}}</button></sc-for></div>\r
    <span class="t-foot">{{extraNote}}</span>\r
    <div class="group white"><div class="row"><span style="flex: 1;">Kesishish burchagi</span><div class="stepper"><button onClick="{{aD}}" aria-label="Kesishish burchagi — kamaytirish">−</button><span class="v">{{ang}}</span><button onClick="{{aU}}" aria-label="Kesishish burchagi — oshirish">+</button></div></div><div class="row"><span style="flex: 1;">Burilish radiusi</span><div class="stepper"><button onClick="{{rD}}" aria-label="Burilish radiusi — kamaytirish">−</button><span class="v">{{R}}</span><button onClick="{{rU}}" aria-label="Burilish radiusi — oshirish">+</button></div></div></div>\r
    <span class="lbl">Hisobiy tezlik · asosiy / kesishuvchi</span>\r
    <div class="seg sm"><sc-for list="{{vA}}" as="v"><button aria-pressed="{{v.p}}" onClick="{{v.pick}}">{{v.n}}</button></sc-for></div>\r
    <div class="seg sm"><sc-for list="{{vB}}" as="v"><button aria-pressed="{{v.p}}" onClick="{{v.pick}}">{{v.n}}</button></sc-for></div>\r
    <span class="lbl">Sharoit va boshqaruv</span>\r
    <div class="seg sm"><sc-for list="{{rek}}" as="v"><button aria-pressed="{{v.p}}" onClick="{{v.pick}}">{{v.n}}</button></sc-for></div>\r
    <div class="seg sm"><sc-for list="{{ctl}}" as="v"><button aria-pressed="{{v.p}}" onClick="{{v.pick}}">{{v.n}}</button></sc-for></div>\r
    <span class="lbl">Elementlar</span>\r
    <div class="group white" style="padding: 4px;"><sc-for list="{{opts}}" as="i"><button class="itm" onClick="{{i.tog}}"><span class="check {{i.c}}" style="width: 20px; height: 20px;"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg></span><span style="flex: 1;">{{i.n}}</span><span class="t-foot">{{i.src}}</span></button></sc-for></div>\r
    <span class="lbl">Burilish izi · dizayn avtomobili</span>\r
    <div class="seg sm"><sc-for list="{{tdir}}" as="v"><button aria-pressed="{{v.p}}" onClick="{{v.pick}}">{{v.n}}</button></sc-for></div>\r
    <div class="seg sm"><sc-for list="{{veh}}" as="v"><button aria-pressed="{{v.p}}" onClick="{{v.pick}}">{{v.n}}</button></sc-for></div>\r
    <span class="t-foot">{{vehNote}}</span>\r
    <div class="group white" style="padding: 4px 10px;"><div class="lim" style="font-size: 11px; color: #8f8a80;"><span style="flex: 1;">Avtomobil</span><span style="width: 44px; text-align: right;">Ri</span><span style="width: 44px; text-align: right;">Ro</span><span style="width: 54px; text-align: right;">Boʻlak</span><span style="width: 50px; text-align: right;">R 1+1</span></div><sc-for list="{{cmp}}" as="r"><div class="lim" style="font-size: 12px;"><span style="flex: 1; display: flex; align-items: center; gap: 6px;"><i style="width: 10px; height: 10px; border-radius: 50%; background: {{r.c}}; flex: none;"></i>{{r.n}}</span><span class="num" style="width: 44px; text-align: right;">{{r.ri}}</span><span class="num" style="width: 44px; text-align: right;">{{r.ro}}</span><b class="num" style="width: 54px; text-align: right; color: {{r.sc}};">{{r.ln}}</b><span class="num" style="width: 50px; text-align: right;">{{r.rk}}</span></div></sc-for><span class="t-foot">R 1+1 — avtomobil oʻz boʻlagidan chiqmay burilishi uchun eng kichik bordyur radiusi (andoza hisob).</span></div>\r
  </aside>\r
  <main style="position: absolute; top: 124px; left: 286px; right: 372px; bottom: 12px;">\r
    <div class="card" style="position: absolute; inset: 0; overflow: hidden; border-radius: 22px;">\r
      <div style="position: absolute; top: 12px; right: 14px; z-index: 2;"><div class="seg sm" style="width: 150px;"><sc-for list="{{gfx}}" as="v"><button aria-pressed="{{v.p}}" onClick="{{v.pick}}">{{v.n}}</button></sc-for></div></div>\r
      <svg viewBox="0 0 784 860" style="position: absolute; inset: 0; width: 100%; height: 100%;" role="img" aria-label="{{alt}}">\r
        <rect width="784" height="860" fill="#ffffff"></rect>\r
        <sc-for list="{{draw}}" as="p"><path d="{{p.d}}" fill="{{p.f}}" stroke="{{p.s}}" stroke-width="{{p.w}}" stroke-dasharray="{{p.da}}" opacity="{{p.o}}" stroke-linecap="round" stroke-linejoin="round" transform="{{p.t}}"></path></sc-for>\r
        <sc-for list="{{txt_m}}" as="t"><text x="{{t.x}}" y="{{t.y}}" text-anchor="middle" font-size="{{t.fs}}" font-weight="{{t.fw}}" fill="{{t.c}}" font-family="{{t.ff}}">{{t.t}}</text></sc-for><sc-for list="{{txt_s}}" as="t"><text x="{{t.x}}" y="{{t.y}}" text-anchor="start" font-size="{{t.fs}}" font-weight="{{t.fw}}" fill="{{t.c}}" font-family="{{t.ff}}">{{t.t}}</text></sc-for><sc-for list="{{txt_e}}" as="t"><text x="{{t.x}}" y="{{t.y}}" text-anchor="end" font-size="{{t.fs}}" font-weight="{{t.fw}}" fill="{{t.c}}" font-family="{{t.ff}}">{{t.t}}</text></sc-for>\r
      </svg>\r
      <canvas id="ksSimCv" style="position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;"></canvas>\r
    </div>\r
  </main>\r
  <aside class="panel" style="position: absolute; top: 76px; right: 12px; width: 348px; bottom: 12px; padding: 14px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; z-index: 2;">\r
    <span class="lbl">Qatlamlar · koʻrsatish / yashirish</span>\r
    <div class="group white" style="padding: 4px;"><sc-for list="{{lay}}" as="i"><button class="itm" onClick="{{i.tog}}"><span class="check {{i.c}}" style="width: 20px; height: 20px;"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg></span><span style="flex: 1;">{{i.n}}</span><span class="t-foot">{{i.src}}</span></button></sc-for></div>\r
    <span class="lbl">Harakat modeli <b style="display: inline-block; margin-left: 4px; padding: 0 5px; border-radius: 4px; background: #4c5bd4; color: #ffffff; font: 600 10px/16px 'IBM Plex Mono', monospace; letter-spacing: .04em;">BETA</b></span>\r
    <div class="group white" id="ksSim" style="padding: 8px 10px; display: flex; flex-direction: column; gap: 6px;">\r
      <div class="lim"><span>Asosiy koʻcha · har yoʻnalish, avt/soat</span><input class="input" type="number" min="0" max="3000" step="50" data-k="simQa" style="width: 72px;" value="{{simQa}}" onInput="{{simIn}}" aria-label="Asosiy koʻcha talabi"></div>\r
      <div class="lim"><span>Kesishuvchi · har yoʻnalish, avt/soat</span><input class="input" type="number" min="0" max="3000" step="50" data-k="simQb" style="width: 72px;" value="{{simQb}}" onInput="{{simIn}}" aria-label="Kesishuvchi koʻcha talabi"></div>\r
      <span class="t-foot">Ulush, %: ↰ chapga · ↑ toʻgʻriga · ↱ oʻngga</span>\r
      <div style="display: flex; gap: 6px;"><input class="input" type="number" min="0" max="100" data-k="simL" style="flex: 1; min-width: 0;" value="{{simL}}" onInput="{{simIn}}" aria-label="Chapga ulushi"><input class="input" type="number" min="0" max="100" data-k="simS" style="flex: 1; min-width: 0;" value="{{simS}}" onInput="{{simIn}}" aria-label="Toʻgʻriga ulushi"><input class="input" type="number" min="0" max="100" data-k="simR" style="flex: 1; min-width: 0;" value="{{simR}}" onInput="{{simIn}}" aria-label="Oʻngga ulushi"></div>\r
      <div class="lim"><span>Avtobus · har yoʻnalish, avt/soat</span><input class="input" type="number" min="0" max="200" step="5" data-k="simB" style="width: 72px;" value="{{simB}}" onInput="{{simIn}}" aria-label="Avtobuslar oqimi"></div>\r
      <sc-if value="{{simPed}}"><div class="lim"><span>Piyodalar · har oʻtish joyi, kishi/soat</span><input class="input" type="number" min="0" max="2000" step="50" data-k="simP" style="width: 72px;" value="{{simP}}" onInput="{{simIn}}" aria-label="Piyodalar oqimi"></div></sc-if>\r
      <sc-if value="{{simSig}}"><div class="lim"><span>Svetofor sikli, s</span><input class="input" type="number" min="40" max="180" step="5" data-k="simC" style="width: 72px;" value="{{simC}}" onInput="{{simIn}}" aria-label="Svetofor sikli"></div></sc-if>\r
      <sc-if value="{{simOk}}"><div style="display: flex; gap: 6px;"><button class="btn btn-sm" id="ksSimRun" onClick="{{simRun}}">Hisoblash</button><button class="btn btn-sm btn-ghost" id="ksSimPlay" onClick="{{simPlay}}">{{simPlayT}}</button></div></sc-if>\r
      <span class="t-foot" id="ksSimLive">{{simMsg}}</span>\r
      <sc-for list="{{simRows}}" as="r"><div class="lim"><span>{{r.n}}</span><b class="num" style="color: {{r.c}};">{{r.v}}</b></div></sc-for>\r
      <span class="t-foot">{{simNote}}</span>\r
    </div>\r
    <span class="lbl">Koʻrsatkichlar</span>\r
    <div class="group white" style="padding: 6px 10px;"><sc-for list="{{mets}}" as="l"><div class="lim"><span>{{l.n}}</span><b>{{l.v}}</b></div></sc-for></div>\r
    <span class="lbl"><span>Tekshiruv</span> · {{okCount}}</span>\r
    <div class="group white" style="padding: 2px 10px;"><sc-for list="{{checks}}" as="r"><div class="chk"><i style="background: {{r.c}};"></i><span style="flex: 1;">{{r.n}}<span class="src">{{r.src}}</span></span><b class="num" style="color: {{r.c}};">{{r.v}}</b></div></sc-for></div>\r
    <span class="lbl">Toʻqnashuv nuqtalari</span>\r
    <div class="group white" style="padding: 6px 10px;"><sc-for list="{{cfl}}" as="l"><div class="lim" style="justify-content: flex-start; gap: 8px;"><i style="width: 12px; height: 12px; border-radius: 50%; border: 2.5px solid {{l.c}}; flex: none;"></i><span>{{l.n}}</span></div></sc-for><span class="t-foot">Dizayn avtomobili izi boʻyicha · «Hammasi»da — avtobus.</span></div>\r
    <div class="note">{{note}}</div>\r
    <span class="lbl">Belgilar</span>\r
    <div class="group white" style="padding: 6px 10px;"><sc-for list="{{signs}}" as="l"><div class="lim" style="justify-content: flex-start; gap: 8px;"><i style="width: 14px; height: 14px; border-radius: {{l.r}}; background: {{l.c}}; border: 2px solid {{l.b}}; flex: none;"></i><span>{{l.n}}</span></div></sc-for><span class="t-foot">YHQ ilovasidagi raqamlar hali tekshirilmagan — faqat nomlar.</span></div>\r
  </aside>\r
</div>\r
`;export{e as default};