// 테스트용 가상 계정 데이터. 실제 계정 ID나 닉네임을 넣지 마세요.
export const FAKE_ID = "0123456789abcdef01234567";
export const OTHER_ID = "fedcba9876543210fedcba98";

export function officialJson(over: Record<string, unknown> = {}, id = FAKE_ID) {
  return {
    Results: [
      {
        AccountId: { $oid: id },
        DisplayName: "가상텐노<img src=x onerror=alert(1)>",
        PlayerLevel: 33,
        LoadOutInventory: {
          XPInfo: [
            { ItemType: "/Lotus/Powersuits/Alchemist/Alchemist", XP: 1_600_000 },
            { ItemType: "/Lotus/Powersuits/Alchemist/Alchemist", XP: 20 }, // 중복: 큰 값만
            { ItemType: "/Lotus/Weapons/Cephalon/Primary/CephPrimary/CephPrimary", XP: 450_000 },
            { ItemType: "/Lotus/Weapons/ClanTech/Bio/AcidDartPistol", XP: 1234 },
            { ItemType: "/Lotus/Types/Friendly/PlayerControllable/Weapons/DuviriDualSwordsWeapon", XP: 99_000 },
            { ItemType: "/Lotus/Weapons/Grineer/HeavyWeapons/GrnHeavyGrenadeLauncher", XP: 5000 },
            { ItemType: "/Lotus/Weapons/Tenno/Archwing/Melee/Archaxe/ArchAxeWeapon", XP: 4000 },
            { ItemType: "/Lotus/Types/Friendly/Pets/MoaPets/MoaPetComponents/CryoxionWeapon", XP: 3000 },
            { ItemType: "/Lotus/Unknown/Cosmetic/Thing", XP: 10 }, // 이름표에 없음
            { ItemType: "/Lotus/Weapons/Zero", XP: 0 }, // 0은 제외
          ],
        },
        Missions: [
          { Tag: "SolNode1", Completes: 3 },
          { Tag: "SolNode1", Completes: 1, Tier: 1 }, // 강철의 길: 전체 노드 수는 중복으로 세지 않음
          { Tag: "SolNode2", Completes: 0 },
          { Tag: "EarthToVenusJunction", Completes: 1 },
          { Tag: "EarthToMarsJunction", Completes: 2 },
          { Tag: "MarsToCeresJunction", Completes: 0 },
        ],
        ChallengeProgress: [
          { Name: "NPCompleteQuest", Progress: 1 },
          { Name: "TheNewWarTitleChallenge", Progress: 1 },
          { Name: "EVCompleteQuest", Progress: 1 }, // 쓰지 않는 단서
          { Name: "DuviriTitleChallenge", Progress: 0 }, // 1이 아니면 무시
        ],
        UnlockedOperator: true,
        Affiliations: [{ Tag: "QuillsSyndicate", Title: 2 }],
        ...over,
      },
    ],
  };
}

