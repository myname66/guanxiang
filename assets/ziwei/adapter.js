'use strict';

window.GuanxiangChart = {
  create(form, birth) {
    // The existing form already applies summer time and true solar time.
    // Its fallback supports lunar years outside the bundled calendar.
    if (!birth.corrected) return undefined;

    const [year, month, day] = birth.corrected.slice(0, 10).split('-').map(Number);
    const leapMonth = { current: 'origin-month', next: 'next-month', half: 'split' }[form.boundary];
    const chart = window.GuanxiangZiwei.generateChart(
      { year, month, day, hour: birth.hour, gender: form.sex },
      { leapMonth },
    );
    return {
      source: 'Renhuai123/ziwei-doushu@b79d436',
      yearStem: chart.lunarInfo.yearStem,
      yearBranch: chart.lunarInfo.yearBranch,
      life: chart.mingGongBranch,
      body: chart.shenGongBranch,
      bureau: chart.wuxingJu,
      palaces: chart.palaces.map(({ branch, stem, name, stars, daXianAge }) => ({
        branch, stem, name, stars, daXianAge,
      })),
    };
  },
};

document.querySelector('#ziwei-guide').addEventListener('submit', event => {
  event.preventDefault();
  const words = event.currentTarget.elements.query.value.match(/[a-zA-Z0-9一-龥]/gu) || [];
  const tokens = words.concat(words.slice(1).map((word, index) => words[index] + word));
  const { topics, weights } = window.GuanxiangGuideModel;
  const output = document.querySelector('#ziwei-guide-result');
  if (!tokens.some(token => Object.prototype.hasOwnProperty.call(weights[0], token))) {
    output.textContent = '可搜索：真太阳时、夏令时、闰月、四化、星曜亮度、大限。';
    return;
  }
  const scores = weights.map(weightsForTopic =>
    tokens.reduce((sum, token) => sum + (weightsForTopic[token] || 0), 0),
  );
  const [title, description] = topics[scores.indexOf(Math.max(...scores))];
  output.textContent = title + ' · ' + description;
});
