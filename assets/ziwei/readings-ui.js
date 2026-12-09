(() => {
  const labels = {overview:'命格总览', personality:'性格', love:'感情', career:'事业', wealth:'财运', health:'健康', family:'兄弟', children:'子女', move:'迁移', friends:'人际', home:'田宅', spirit:'福德', parents:'父母'};
  let activeKey = '', cached, pending;
  const section = document.querySelector('#gx-library');
  const menu = section.querySelector('select');
  const body = section.querySelector('p');
  function show() {
    const ids = cached?.rows[activeKey]?.[menu.value];
    body.textContent = ids ? ids.map(id => cached.lines[id]).join('\n\n') : '本盘暂无该主题的筛选资料。';
  }
  window.gxReadingMonth = (month, lines, rows) => {
    if (!activeKey.startsWith(month)) return;
    cached = {month,lines,rows};
    show();
  };
  function load() {
    if (!section.open || !activeKey) return;
    const month = activeKey.slice(0,7);
    if (cached?.month === month) return show();
    pending?.remove();
    cached = null;
    body.textContent = '正在读取本地资料…';
    const script = document.createElement('script');
    script.src = 'ziwei/readings/'+month+'.js';
    script.onload = () => script.remove();
    script.onerror = () => {script.remove(); if(activeKey.startsWith(month)) body.textContent = '本月资料读取失败，请收起后重试。';};
    pending = script;
    document.head.append(script);
  }
  for (const [key,label] of Object.entries(labels)) menu.add(new Option(label,key));
  section.ontoggle = load;
  menu.onchange = () => { if(cached) show(); };
  window.gxShowReadings = record => {
    const date = (record.birth.corrected || '').slice(0,10);
    const valid = /^\d{4}-\d\d-\d\d$/.test(date) && +date.slice(0,4)>=1950 && +date.slice(0,4)<=2026;
    activeKey = valid ? [date,record.birth.hour,record.f.sex].join('-') : '';
    section.hidden = !valid;
    section.open = false;
    menu.selectedIndex = 0;
    body.textContent = '';
  };
})();
