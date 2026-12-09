"""Fit a small character n-gram classifier for offline chart-help lookup."""
from collections import Counter
import json
import math
from pathlib import Path

topics = [
    ("真太阳时", "真太阳时使用出生地经度、标准时区和均时差。先减去已勾选的夏令时，再校正。", "出生地经度|真太阳时计算|标准时区偏移|均时差修正|太阳时跨日|如何填写经度"),
    ("夏令时", "如果填入的是夏令时的钟表读数，勾选夏令时会减去一小时。", "夏令时减一小时|夏令时间|夏令时校正|拨快一小时|钟表读数减一小时"),
    ("闰月", "月中分界以农历初一至十五为本月，十六日起按下月排盘。也可指定本月或下月。", "闰月分界|闰月初一|十六以下月排|农历闰月|闰月算本月"),
    ("四化", "星名后标出的化禄、化权、化科、化忌是生年四化。", "生年四化|化禄化权|化科化忌|四化标记|星曜化禄"),
    ("亮度", "庙、旺、得、利、平、不、陷等是星曜亮度等级。", "星曜亮度|庙旺得利|庙旺平陷|亮度等级|星星旺陷"),
    ("大限", "宫格里的大限表示该宫对应的年龄段。", "大限年龄区间|大限怎么看|十年大限|各宫年龄段|大限起岁"),
]
validation = [
    ("太阳时要填什么经度", 0), ("均时差怎么用", 0),
    ("夏令时要减多久", 1), ("出生时钟拨快了一小时", 1),
    ("闰月十六算哪个月", 2), ("闰月前半月如何排", 2),
    ("为什么有化忌", 3), ("查生年化科", 3),
    ("庙旺是什么意思", 4), ("亮度的陷是什么意思", 4),
    ("大限从几岁开始", 5), ("大限的年龄怎么看", 5),
]

def features(text):
    chars = ''.join(c for c in text if c.isalnum())
    return [chars[i:i+n] for n in (1, 2) for i in range(len(chars)-n+1)]

counts = [Counter(feature for query in row[2].split('|') for feature in features(query)) for row in topics]
vocab = sorted(set().union(*counts))
weights = [
    {f: math.log((count[f]+1)/(sum(count.values())+len(vocab))) for f in vocab}
    for count in counts
]

def predict(query):
    tokens = features(query)
    return max(range(len(weights)), key=lambda i: sum(weights[i].get(t, 0) for t in tokens))

correct = sum(predict(text)==expected for text, expected in validation)
print(f'Training queries: {sum(len(row[2].split("|")) for row in topics)}; held-out: {correct}/{len(validation)}')
assert correct == len(validation)
output = Path(__file__).resolve().parents[1] / 'assets/ziwei/guide-model.js'
data = {'topics': [row[:2] for row in topics], 'weights': weights}
output.write_text('window.GuanxiangGuideModel = '+json.dumps(data, ensure_ascii=False, separators=(',', ':'))+';\n', encoding='utf-8')
