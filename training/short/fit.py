"""Train a small linear model for short excerpts. Requires numpy and scikit-learn."""
import collections, json, random, re, subprocess, sys
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.svm import LinearSVC
root = Path(__file__).resolve().parents[2]
directory = Path(sys.argv[1])
topics = json.loads((directory/'MANIFEST.json').read_text())['topics']
def corpus(years):
    docs = collections.defaultdict(set)
    for year in years:
        proc = subprocess.Popen(['zstd','--long=27','-dc',str(directory/f'year-{year}.jsonl.zst')],stdout=subprocess.PIPE)
        for i,line in enumerate(proc.stdout):
            if i % 29: continue
            chart=json.loads(line)
            for label,topic in enumerate(topics):
                for paragraph in chart['c'][topic].splitlines():
                    if not paragraph or re.search(r'^[#*>\[]|天纪|倪师|倪海|[「」“”『』【】]',paragraph): continue
                    for sentence in re.split('[。！？；]',paragraph):
                        s=re.sub('[^一-鿿]','',sentence)
                        if 8<=len(s)<=45: docs[s].add(label)
        if proc.wait(): raise RuntimeError(year)
    return docs
train=corpus([1950,1963,1977,1989,2001,2014,2024])
test=corpus([2025,2026])
rng=random.Random(7021)
def select(data,per_class,excluded):
    result=[]
    for label in range(13):
        pool=sorted(s for s,labels in data.items() if labels=={label} and s not in excluded)
        result.extend((s,label) for s in rng.sample(pool,min(len(pool),per_class)))
    return result
training=select(train,6000,set())
testing=select(test,500,train)
vectorizer=CountVectorizer(analyzer='char',ngram_range=(1,2),binary=True,min_df=2,max_features=24000)
matrix=vectorizer.fit_transform([s for s,_ in training])
model=LinearSVC(C=0.3,dual='auto',random_state=7021).fit(matrix,[y for _,y in training])
data={'vocabulary':vectorizer.get_feature_names_out().tolist(),'weights':np.rint(model.coef_*1000).astype(int).tolist(),'bias':np.rint(model.intercept_*1000).astype(int).tolist()}
(root/'assets/ziwei/short-model.js').write_text('window.GuanxiangShortModel='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
Path('/tmp/gx-short-holdout.json').write_text(json.dumps(testing,ensure_ascii=False))
fresh = select(corpus([2015,2018]),500,set(train) | set(test))
Path('/tmp/gx-short-fresh.json').write_text(json.dumps(fresh,ensure_ascii=False))
print(len(training),len(testing),collections.Counter(y for _,y in testing),flush=True)
