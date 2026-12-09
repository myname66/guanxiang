'use strict';

(() => {
  const form = document.querySelector('#ziwei-topic');
  const output = document.querySelector('#ziwei-topic-result');
  const topics = [
    ['命格总览', /命[盘格]总览|整体运势|人生走向|总体格局|总体走向|人生整体|一生运势|一生的运势|命盘概括|总的概括|总体发展|整个人生|一生命运|人生大方向|人生轨迹|综合运势/],
    ['性格', /性格|个性|脾气|冲动|害羞|内向|外向|情绪化|做事.*想太多|急躁|慢热|胆小|固执|多疑|敏感|优柔寡断|暴躁|爱发火|容易生气|拖延|犹豫不决/],
    ['感情', /感情|恋爱|伴侣|婚姻|结婚|对象|桃花|分手|两个人.*在一起|相亲|暗恋|复合|交往|另一半|前任|表白|约会|夫妻|情侣|老公|老婆|男友|女友/],
    ['事业', /事业|工作|升职|晋升|转行|职业|求职|跳槽|创业|就业|面试|录用|入职|转正|裁员|辞职|领导|老板|上司|岗位|带团队|当主管|开公司/],
    ['财运', /财运|收入|存钱|存不下|攒钱|攒不住|开销|投资|理财|赚钱|存款|月光|欠款|负债|借贷|收支|入不敷出|积蓄|薪水|工资|还债|预算|攒不下/],
    ['健康', /健康|睡眠|失眠|体力|疲倦|疲劳|身体|体检|睡得|头疼|胃疼|胸闷|作息|熬夜|腰酸|生病|养病|精神不振/],
    ['兄弟', /兄弟|姐妹|手足|哥哥|姐姐|弟弟|妹妹|我哥|我姐|我妹|我弟|亲哥|亲姐|胞弟|胞妹/],
    ['子女', /子女|孩子|儿子|女儿|小孩|育儿|我家娃|带娃|养娃|亲子|育儿|宝宝|当爸|当妈/],
    ['迁移', /迁移|外地|家乡|异地|搬家|移居|国外|出国|远行|他乡|海外|出差|远走|移民|换城市|离乡|异乡|定居/],
    ['人际', /人际|朋友|同学|同事|贵人|社交|交友|人脉|闺蜜|伙伴|合群|圈子|社团|被孤立|交心/],
    ['田宅', /田宅|房产|置业|买房|租房|房子|不动产|住房|祖业|首付|房贷|买楼|卖房|房租|住宅|公寓|宅基地|学区房/],
    ['福德', /福德|内心|独处|放松|心安|精神生活|内在满足|清闲|自在|知足|空虚|宁静|安心|幸福感|心累|安宁/],
    ['父母', /父母|爸爸|妈妈|我爸|我妈|长辈|双亲|亲妈|亲爸|母亲|父亲|我娘|我爹|爸妈|双老/],
  ];
  const selection = form.elements.confirmedTopic;
  for (const [name] of topics) selection.add(new Option(name, name));

  function scorePassage(text) {
    const { weights, buckets } = window.GuanxiangV4Topics;
    const size = Math.min(64, text.length - 1);
    const scores = weights.map(() => 0);
    for (let i = 0; i < size; i++) {
      const offset = Math.floor(i * (text.length - 1) / size);
      const bucket = (text.charCodeAt(offset) * 127 + text.charCodeAt(offset + 1)) % buckets;
      weights.forEach((row, index) => { scores[index] += row[bucket]; });
    }
    return topics[scores.indexOf(Math.max(...scores))][0];
  }

  const shortModel = window.GuanxiangShortModel;
  const indices = new Map(shortModel.vocabulary.map((word, i) => [word, i]));
  function shortSuggestion(text) {
    const features = new Set();
    for (let i=0; i<text.length; i++) {
      for (const term of [text[i], text.slice(i,i+2)]) {
        const index = indices.get(term);
        if (index !== undefined) features.add(index);
      }
    }
    if (features.size < 3) return '';
    const ranked = shortModel.bias.map((bias, i) => {
      let score = bias;
      for (const index of features) score += shortModel.weights[i][index];
      return { score, name:topics[i][0] };
    }).sort((a,b) => b.score-a.score);
    return ranked[0].score > 0 && ranked[0].score-ranked[1].score >= 650 ? ranked[0].name : '';
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const input = form.elements.excerpt.value;
    const text = input.split('\n').filter(line => {
      const trimmed = line.trimStart();
      return trimmed && !/^(?:[#>*]|\[)|天[纪紀]|倪(?:[师師]|海[厦廈])|[「」『』“”"‘’]/.test(trimmed);
    }).join('').replace(/[^一-鿿]/g, '');
    selection.value = '';
    if (text.length < 2) {
      output.textContent = '请输入至少两个可识别的汉字，或直接选择主题。';
      return;
    }
    if (text.length >= 64) {
      output.textContent = '建议主题：' + scorePassage(text);
      return;
    }
    const matches = topics.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
    const suggestion = shortSuggestion(text);
    const question = /[?？]|该|想问|想知道|怎么|怎样|如何|是否|能否|会不会|能不能|适合|为什么|吗|多久|什么时候|有没有/.test(input);
    if (matches.length === 1 && (question || suggestion === matches[0])) {
      output.textContent = '建议主题：' + matches[0];
    } else if (matches.length > 1) {
      output.textContent = '可能涉及：' + matches.join('、') + '。请选择主题。';
    } else {
      output.textContent = !matches.length && suggestion ? '建议主题：' + suggestion : '请直接选择主题，或使用 DeepSeek 在线辅助。';
    }
  });

  selection.addEventListener('change', () => {
    output.textContent = selection.value ? '已选主题：' + selection.value : '';
  });
})();
