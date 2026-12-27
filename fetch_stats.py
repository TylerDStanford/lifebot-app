import json,re,time,urllib.request,datetime,os
CH={"Spireborn Tales (YouTube)":"UCbpYd9f2xOxk-u8O1tVcCNQ"}
old=json.load(open("stats.json")) if os.path.exists("stats.json") else {"yt":{}}
out={"updated":datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),"yt":old["yt"]}
for n,c in CH.items():
    for t in range(5):
        try:
            r=urllib.request.Request("https://www.youtube.com/feeds/videos.xml?channel_id="+c,headers={"User-Agent":"Mozilla/5.0"})
            x=urllib.request.urlopen(r,timeout=20).read().decode()
            v=[int(i) for i in re.findall(r'<media:statistics views="(\d+)"',x)]
            if not v: raise ValueError("Missing video statistics")
            out["yt"][n]={"videos":len(v),"views":sum(v),"top":max(v or [0]),"newest":v[0] if v else 0};break
        except Exception as e: time.sleep(3*(t+1))
    else: raise SystemExit("Feed unavailable, retaining previous snapshot")
json.dump(out,open("stats.json","w"),indent=1)
