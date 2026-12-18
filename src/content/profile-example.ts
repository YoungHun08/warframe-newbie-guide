// '예시 보기'용 가상 계정. 실제 API를 부르지 않고, 실제 계정 정보도 아니에요.
// WFCD 응답과 같은 모양으로 만들어서 진짜 불러오기와 같은 과정으로 화면을 그린다.
const junctions = ["EarthToVenusJunction", "VenusToMercuryJunction", "EarthToMarsJunction"];
const nodes = [...junctions, ...Array.from({ length: 45 }, (_, i) => `ExampleNode${i + 1}`)];

export const EXAMPLE_PROFILE = {
  accountId: "0000000000000000000e0a01",
  displayName: "예시 텐노",
  masteryRank: 5,
  loadout: {
    xpInfo: [
      { uniqueName: "/Lotus/Powersuits/Excalibur/Excalibur", xp: 900000 },
      { uniqueName: "/Lotus/Powersuits/Mag/Mag", xp: 184500 },
      { uniqueName: "/Lotus/Weapons/Tenno/Rifle/Rifle", xp: 450000 },
      { uniqueName: "/Lotus/Weapons/Tenno/Pistol/Pistol", xp: 101250 },
      { uniqueName: "/Lotus/Weapons/Tenno/Melee/LongSword/LongSword", xp: 275000 },
    ],
  },
  missions: nodes.map((nodeKey) => ({ nodeKey, completes: 1 })),
  challengeProgress: [
    { name: "VMCompleteQuestVox", progress: 1 },
    { name: "SayasVigil", progress: 1 },
  ],
  unlockedOperator: false,
  syndicates: [],
};
