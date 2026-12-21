# 강철의 길을 열 때 깨야 하는 노드 목록을 src/data/nodes.json 으로 만든다.
# 기준: 공식 위키 The Steel Path 문서의 해금 조건 + Module:Missions/data 에서 완료 여부를 기록하는(IsTracked) 노드.
# 사용법:
#   curl -L 'https://wiki.warframe.com/w/Module:Missions/data?action=raw' -o /tmp/missions.lua
#   curl 'https://api.warframestat.us/solNodes?language=ko' -o /tmp/nodes-ko.json
#   python3 scripts/build-nodes.py /tmp/missions.lua /tmp/nodes-ko.json   (끝에 날짜를 붙이면 확인한 날로 적는다. 없으면 오늘)
import datetime, json, re, sys

PLANETS = [("Earth", "지구"), ("Venus", "금성"), ("Mercury", "수성"), ("Mars", "화성"), ("Phobos", "포보스"), ("Ceres", "세레스"),
           ("Jupiter", "목성"), ("Europa", "유로파"), ("Saturn", "토성"), ("Uranus", "천왕성"), ("Neptune", "해왕성"), ("Pluto", "명왕성"),
           ("Eris", "에리스"), ("Sedna", "세드나"), ("Void", "보이드"), ("Deimos", "데이모스"), ("Lua", "루아"), ("Kuva Fortress", "쿠바 요새")]
KO = dict(PLANETS)
TYPES = {"Exterminate": "섬멸", "Mobile Defense": "기동 방어", "Defense": "방어", "Survival": "생존", "Rescue": "구출", "Capture": "생포",
         "Sabotage": "사보타주", "Assassination": "암살 (보스)", "Spy": "첩보", "Interception": "요격", "Solar Rail Junction": "교차점",
         "Disruption": "교란", "Excavation": "발굴", "Free Roam": "오픈 월드", "Defection": "망명", "Hijack": "하이재킹", "Arena": "아레나",
         "Follie's Hunt": "폴리의 사냥", "Mirror Defense": "거울 방어", "Rush": "러시", "Pursuit": "추적", "Infested Salvage": "감염체 회수",
         "Assault": "강습", "Shrine Defense": "신사 방어"}
SKIP = {"Abyssal Zone"}  # 신디케이트 열쇠로 들어가는 미션이라 별자리 지도의 노드가 아니다
EXTRA = {"SolNode451"}  # Saya's Visions: 기록 표시는 없지만 해금 조건에 이름이 적혀 있다

lua = open(sys.argv[1], encoding="utf-8").read()
api = json.load(open(sys.argv[2], encoding="utf-8"))
out = {en: [] for en, _ in PLANETS}
for m in re.finditer(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", lua[lua.index("MissionDetails") + 20:]):
    s = m.group(0)
    get = lambda k: (re.search(r"\b" + k + r'\s*=\s*"([^"]*)"', s) or [None, None])[1]
    num = lambda k: int((re.search(r"\b" + k + r"\s*=\s*(\d+)", s) or [0, 0])[1])
    name, planet, uid = get("Name"), get("Planet"), get("InternalName")
    if planet not in out or not uid or name in SKIP or ("IsTracked = true" not in s and uid not in EXTRA):
        continue
    kind = TYPES[get("Type")]
    arch = "아크윙" in api.get(uid, {}).get("type", "") or "Archwing" in api.get(uid, {}).get("type", "")
    if get("Type") == "Solar Rail Junction":
        name = KO[name.replace(" Junction", "")] + " 교차점"
    if get("Type") == "Follie's Hunt":
        name = "Follie's Hunt"
    out[planet].append({"id": uid, "name": name, "type": kind + (" · 아크윙" if arch else ""), "lv": [num("MinLevel"), num("MaxLevel")]})
planets = [{"id": en.lower().replace(" ", "-"), "name": ko, "nodes": sorted(out[en], key=lambda n: (n["type"] == "교차점", n["lv"], n["name"]))} for en, ko in PLANETS]
json.dump({"checked": sys.argv[3] if len(sys.argv) > 3 else str(datetime.date.today()), "planets": planets}, open("src/data/nodes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(sum(len(p["nodes"]) for p in planets), [(p["name"], len(p["nodes"])) for p in planets])
