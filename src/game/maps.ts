import type { ChapterDef, ChapterId, DoorDef, SmsMessage } from './types';
import { DVINA_EXIT_BEACON, KEYPAD_CODE } from './types';

/**
 * 4 completely separate, vast (~110-120m) atmospheric Vitebsk maps.
 * Players NEVER see the next district over a fence — leaving a chapter means walking
 * deep into a grimy olive-tiled underground pedestrian tunnel (exact user ref #1)
 * with flickering bulkhead sconces, black graffiti tags, and a fade-to-black chapter load.
 */

export const STORY_SMS: SmsMessage[] = [
  {
    id: 'sms_luchesa',
    chapter: 'luchesa',
    sender: 'Мама',
    time: '03:14',
    text: 'Где ты? Последний поезд уже прошёл. Возвращайся домой скорее, на улице темно и туман.',
  },
  {
    id: 'sms_tri',
    chapter: 'tri_shtyka',
    sender: 'Саша',
    time: '03:14',
    text: 'На площади Победы ни души... Свет погас в панельках. Не ходи через переход к Ратуше один.',
  },
  {
    id: 'sms_rat',
    chapter: 'ratusha',
    sender: 'Неизвестный',
    time: '03:14',
    text: 'Часы на башне встали тогда же, когда и на Лучёсе. Код на воротах — время, из которого ты не вышел.',
  },
  {
    id: 'sms_dvi',
    chapter: 'dvina',
    sender: 'Мама',
    time: '03:14',
    text: 'Я всё ещё жду на берегу, у света над Двиной. Просто иди вперёд. Не оборачивайся.',
  },
];

function createLuchesaChapter(): ChapterDef {
  return {
    id: 'luchesa',
    numberLabel: 'ГЛАВА I',
    name: 'Станция Лучёса',
    subtitle: 'Пустые пути, сырой лес и подземный переход',
    fogHex: 0x0f1216,
    fogDensity: 0.024,
    skyTopHex: 0x050709,
    skyHorizonHex: 0x1a1f26,
    ambientIntensity: 0.56,
    spawn: { x: 2.2, z: 36, yaw: 0.14, pitch: 0.02 },
    tunnelMouth: { x: 0, z: -38, dirZ: -1, length: 22 },
    tunnelTrigger: {
      id: 'tr_luch_to_tri',
      label: 'Подземный переход → Площадь Победы',
      x: 0,
      z: -53,
      radius: 3.4,
      targetChapter: 'tri_shtyka',
      requiresGateUnlocked: 'door_luchesa',
    },
    colliders: [
      // Vast outer bounds (58m wide × 116m deep)
      { id: 'b_s', minX: -32, maxX: 32, minZ: 52, maxZ: 56, height: 10 },
      { id: 'b_n', minX: -32, maxX: 32, minZ: -61, maxZ: -58, height: 10 },
      { id: 'b_w', minX: -31, maxX: -27, minZ: -60, maxZ: 55, height: 10 },
      { id: 'b_e', minX: 27, maxX: 31, minZ: -60, maxZ: 55, height: 10 },

      // Long Luchesa station yellow pavilion & blue ticket kiosk
      { id: 'pavilion', minX: -15.5, maxX: -7.5, minZ: 12, maxZ: 34, height: 4.5, blocksSight: true },
      { id: 'kiosk', minX: -7.2, maxX: -5.8, minZ: 18.2, maxZ: 19.8, height: 2.1 },
      // Ramp wall on south-west
      { id: 'ramp_w', minX: -19, maxX: -16, minZ: 28, maxZ: 44, height: 1.8 },
      // Freight train cars stretching deep along tracks
      { id: 'wagon_1', minX: -13.5, maxX: -10.5, minZ: 34.5, maxZ: 48.5, height: 4.0, blocksSight: true },
      { id: 'wagon_2', minX: 8.2, maxX: 11.2, minZ: -12.5, maxZ: 1.5, height: 4.0, blocksSight: true },
      { id: 'wagon_3', minX: -13.5, maxX: -10.5, minZ: -21.5, maxZ: -7.5, height: 4.0, blocksSight: true },
      // Post ЭЦ brick dispatch building (east side, holds Luchesa Key)
      { id: 'ec_post', minX: 15.5, maxX: 23.0, minZ: -25, maxZ: -14, height: 4.2, blocksSight: true },
      // Forest embankments enclosing east & west edges
      { id: 'for_w', minX: -27, maxX: -20.5, minZ: -36, maxZ: 52, height: 8, blocksSight: true },
      { id: 'for_e', minX: 22.5, maxX: 27, minZ: -36, maxZ: 52, height: 8, blocksSight: true },

      // Concrete wall enclosing the north end except the dark underground tunnel mouth!
      { id: 'tun_wall_w', minX: -28, maxX: -3.4, minZ: -38.5, maxZ: -36.5, height: 6, blocksSight: true },
      { id: 'tun_wall_e', minX: 3.4, maxX: 28, minZ: -38.5, maxZ: -36.5, height: 6, blocksSight: true },
      // Enclosed tunnel side walls (z: -38 -> -60, inner corridor width 6.4m)
      { id: 'tun_side_w', minX: -5.0, maxX: -3.2, minZ: -60, maxZ: -37.5, height: 4, blocksSight: true },
      { id: 'tun_side_e', minX: 3.2, maxX: 5.0, minZ: -60, maxZ: -37.5, height: 4, blocksSight: true },
      // Locked gate across tunnel entrance
      { id: 'gate_luchesa_col', minX: -3.2, maxX: 3.2, minZ: -37.9, maxZ: -37.1, height: 3.2, isGate: true, gateId: 'door_luchesa' },
    ],
    doors: [
      {
        id: 'door_luchesa',
        label: 'Решётка подземного перехода',
        x: 0,
        z: -37.5,
        width: 6.4,
        depth: 0.8,
        requiresKeys: ['luchesa_key'],
        unlocked: false,
        colliderId: 'gate_luchesa_col',
      },
    ],
    pickups: [
      { id: 'pk_pipe', kind: 'pipe', label: 'Стальная труба', x: -5.0, y: 0.35, z: 27.5 },
      { id: 'pk_bat_l1', kind: 'battery', label: 'Батарейка 1.5В', x: -5.2, y: 0.35, z: 10.5, amount: 50 },
      { id: 'pk_med_l1', kind: 'medkit', label: 'Шприц с морфином', x: 14.5, y: 0.35, z: 24.0, amount: 1 },
      { id: 'pk_key_l1', kind: 'key', keyId: 'luchesa_key', label: 'Ключ дежурного Лучёсы', x: 14.2, y: 0.45, z: -19.5 },
      { id: 'pk_bat_l2', kind: 'battery', label: 'Батарейка 1.5В', x: -15.5, y: 0.35, z: -26.0, amount: 50 },
    ],
    notes: [
      {
        id: 'note_luchesa',
        title: 'Распоряжение дежурного по ст. Лучёса',
        location: 'Перрон Лучёсы',
        x: -6.4,
        y: 1.25,
        z: 24.5,
        body: [
          'Все пригородные составы остановлены в 03:14. Красное табло на стене павильона больше не переключает время.',
          'Дальше на север — только подземный переход в сторону площади Победы. Ключ от решётки лежит возле поста ЭЦ за дальним товарным вагоном.',
          'Если увидишь что-то в тумане между рельсами — не свети в него слишком долго.',
        ],
      },
    ],
    enemies: [
      { id: 'l_e1', kind: 'stalker', x: 3.5, z: 4.5, patrolYaw: 0 },
      { id: 'l_e2', kind: 'crawler', x: -4.2, z: -16.5, patrolYaw: 0.3 },
      { id: 'l_e3', kind: 'stalker', x: 12.8, z: -27.0, patrolYaw: -Math.PI * 0.5 },
      { id: 'l_e4', kind: 'crawler', x: 16.0, z: 6.0, patrolYaw: Math.PI },
    ],
  };
}

function createTriShtykaChapter(): ChapterDef {
  return {
    id: 'tri_shtyka',
    numberLabel: 'ГЛАВА II',
    name: 'Площадь Победы',
    subtitle: 'Мемориал «Три штыка», панельки и провода в тумане',
    fogHex: 0x11151a,
    fogDensity: 0.022,
    skyTopHex: 0x06080b,
    skyHorizonHex: 0x1d232b,
    ambientIntensity: 0.58,
    spawn: { x: 0, z: 42, yaw: 0, pitch: 0.04 },
    tunnelMouth: { x: 0, z: -42, dirZ: -1, length: 22 },
    tunnelTrigger: {
      id: 'tr_tri_to_rat',
      label: 'Подземный переход → Витебская ратуша',
      x: 0,
      z: -57,
      radius: 3.4,
      targetChapter: 'ratusha',
    },
    colliders: [
      { id: 'b_s', minX: -38, maxX: 38, minZ: 54, maxZ: 58, height: 12 },
      { id: 'b_n', minX: -38, maxX: 38, minZ: -64, maxZ: -61, height: 12 },
      { id: 'b_w', minX: -37, maxX: -33, minZ: -64, maxZ: 56, height: 12 },
      { id: 'b_e', minX: 33, maxX: 37, minZ: -64, maxZ: 56, height: 12 },

      // Towering Soviet panel apartment blocks framing the vast desolate square
      { id: 'pan_w1', minX: -33, maxX: -24, minZ: -14, maxZ: 28, height: 22, blocksSight: true },
      { id: 'pan_e1', minX: 24, maxX: 33, minZ: -18, maxZ: 24, height: 22, blocksSight: true },
      { id: 'pan_w2', minX: -33, maxX: -22, minZ: -38, maxZ: -20, height: 18, blocksSight: true },
      { id: 'pan_e2', minX: 22, maxX: 33, minZ: -38, maxZ: -22, height: 18, blocksSight: true },

      // Huge twin rectangular dark reflecting pools
      { id: 'pool_w', minX: -18.5, maxX: -7.5, minZ: -2.0, maxZ: 26.0, height: 0.7 },
      { id: 'pool_e', minX: 7.5, maxX: 18.5, minZ: -2.0, maxZ: 26.0, height: 0.7 },
      // Central Three Bayonets pedestal core
      { id: 'bayonets_core', minX: -5.2, maxX: 5.2, minZ: -14.5, maxZ: -6.5, height: 34, blocksSight: true },

      // North tunnel mouth enclosure
      { id: 'tun_wall_w', minX: -36, maxX: -3.4, minZ: -42.5, maxZ: -40.5, height: 6, blocksSight: true },
      { id: 'tun_wall_e', minX: 3.4, maxX: 36, minZ: -42.5, maxZ: -40.5, height: 6, blocksSight: true },
      { id: 'tun_side_w', minX: -5.0, maxX: -3.2, minZ: -63, maxZ: -41.5, height: 4, blocksSight: true },
      { id: 'tun_side_e', minX: 3.2, maxX: 5.0, minZ: -63, maxZ: -41.5, height: 4, blocksSight: true },
    ],
    doors: [],
    pickups: [
      { id: 'pk_pistol', kind: 'pistol', label: 'Пистолет ПМ 9мм', x: -3.2, y: 0.4, z: 33.5 },
      { id: 'pk_ammo_t1', kind: 'ammo', label: 'Патроны 9мм (×8)', x: 4.5, y: 0.35, z: 22.0, amount: 8 },
      { id: 'pk_ammo_t2', kind: 'ammo', label: 'Патроны 9мм (×8)', x: -21.0, y: 0.35, z: 10.0, amount: 8 },
      { id: 'pk_med_t1', kind: 'medkit', label: 'Шприц с морфином', x: 21.0, y: 0.35, z: 4.0, amount: 1 },
      { id: 'pk_key_bayonet', kind: 'key', keyId: 'bayonet_seal', label: 'Печать Трёх штыков', x: 0, y: 0.55, z: -17.5 },
      { id: 'pk_bat_t1', kind: 'battery', label: 'Батарейка 1.5В', x: -12.0, y: 0.35, z: -28.0, amount: 50 },
    ],
    notes: [
      {
        id: 'note_bayonets',
        title: 'Скомканная записка у Вечного огня',
        location: 'Площадь Победы',
        x: 3.8,
        y: 1.15,
        z: 30.0,
        body: [
          'Три бетонных лезвия уходят прямо в тучи. Мне кажется, будто весь Витебск вымер много лет назад.',
          'У южной зебры валяется табельный ПМ. Не трать патроны зря — в переходе к Ратуше их не хватит.',
          'Печать лежит с северной стороны постамента. Без неё ворота к Двине не откроются.',
        ],
      },
    ],
    enemies: [
      { id: 't_e1', kind: 'stalker', x: -2.2, z: 16.0, patrolYaw: Math.PI },
      { id: 't_e2', kind: 'crawler', x: 21.0, z: 18.0, patrolYaw: -Math.PI * 0.5 },
      { id: 't_e3', kind: 'crawler', x: -21.0, z: -8.0, patrolYaw: Math.PI * 0.5 },
      { id: 't_e4', kind: 'lantern', x: 0.5, z: -29.0, patrolYaw: 0 },
      { id: 't_e5', kind: 'stalker', x: -10.5, z: -24.0, patrolYaw: 0.5 },
    ],
  };
}

function createRatushaChapter(): ChapterDef {
  return {
    id: 'ratusha',
    numberLabel: 'ГЛАВА III',
    name: 'Витебская ратуша',
    subtitle: 'Улица Ленина, 36 · старый двор и застывшие часы',
    fogHex: 0x0e1116,
    fogDensity: 0.023,
    skyTopHex: 0x040608,
    skyHorizonHex: 0x191e26,
    ambientIntensity: 0.55,
    spawn: { x: 0, z: 40, yaw: 0.08, pitch: 0.05 },
    tunnelMouth: { x: 0, z: -40, dirZ: -1, length: 22 },
    tunnelTrigger: {
      id: 'tr_rat_to_dvi',
      label: 'Тёмный переход → Набережная Двины',
      x: 0,
      z: -55,
      radius: 3.4,
      targetChapter: 'dvina',
      requiresGateUnlocked: 'door_embankment',
    },
    colliders: [
      { id: 'b_s', minX: -36, maxX: 36, minZ: 52, maxZ: 56, height: 12 },
      { id: 'b_n', minX: -36, maxX: 36, minZ: -62, maxZ: -59, height: 12 },
      { id: 'b_w', minX: -35, maxX: -31, minZ: -62, maxZ: 54, height: 12 },
      { id: 'b_e', minX: 31, maxX: 35, minZ: -62, maxZ: 54, height: 12 },

      // Massive grim Baroque City Hall (west side of square, evoking user ref #2!)
      { id: 'ratusha_main', minX: -27, maxX: -9.5, minZ: -20, maxZ: 14, height: 14, blocksSight: true },
      // Old Town merchant block (east side)
      { id: 'suvorova_e1', minX: 11.5, maxX: 29, minZ: -14, maxZ: 16, height: 11, blocksSight: true },
      // Courtyard monuments & dark kiosk
      { id: 'rat_planter_1', minX: 2.0, maxX: 6.0, minZ: 1.5, maxZ: 5.5, height: 1.2 },
      { id: 'rat_obelisk', minX: -2.0, maxX: 2.0, minZ: -19.5, maxZ: -15.5, height: 16, blocksSight: true },
      // Side buildings narrowing approach to embankment gate
      { id: 'rat_wing_w', minX: -29, maxX: -12, minZ: -38, maxZ: -24, height: 10, blocksSight: true },
      { id: 'rat_wing_e', minX: 12, maxX: 29, minZ: -38, maxZ: -24, height: 10, blocksSight: true },

      // North tunnel mouth & keypad wrought-iron gate
      { id: 'tun_wall_w', minX: -34, maxX: -3.4, minZ: -40.5, maxZ: -38.5, height: 6, blocksSight: true },
      { id: 'tun_wall_e', minX: 3.4, maxX: 34, minZ: -40.5, maxZ: -38.5, height: 6, blocksSight: true },
      { id: 'tun_side_w', minX: -5.0, maxX: -3.2, minZ: -61, maxZ: -39.5, height: 4, blocksSight: true },
      { id: 'tun_side_e', minX: 3.2, maxX: 5.0, minZ: -61, maxZ: -39.5, height: 4, blocksSight: true },
      { id: 'gate_rat_col', minX: -3.2, maxX: 3.2, minZ: -39.9, maxZ: -39.1, height: 3.4, isGate: true, gateId: 'door_embankment' },
    ],
    doors: [
      {
        id: 'door_embankment',
        label: 'Ворота перехода к Двине',
        x: 0,
        z: -39.5,
        width: 6.4,
        depth: 0.8,
        requiresKeys: ['bayonet_seal', 'ratusha_key'],
        requiresCode: KEYPAD_CODE,
        unlocked: false,
        colliderId: 'gate_rat_col',
      },
    ],
    pickups: [
      { id: 'pk_ammo_r1', kind: 'ammo', label: 'Патроны 9мм (×8)', x: 6.8, y: 0.35, z: 24.0, amount: 8 },
      { id: 'pk_med_r1', kind: 'medkit', label: 'Шприц с морфином', x: -7.5, y: 0.35, z: 22.0, amount: 1 },
      { id: 'pk_bat_r1', kind: 'battery', label: 'Батарейка 1.5В', x: 7.5, y: 0.35, z: -2.0, amount: 55 },
      { id: 'pk_key_ratusha', kind: 'key', keyId: 'ratusha_key', label: 'Ключ Ратуши', x: -6.8, y: 0.5, z: -4.5 },
      { id: 'pk_ammo_r2', kind: 'ammo', label: 'Патроны 9мм (×8)', x: 6.8, y: 0.35, z: -26.0, amount: 8 },
      { id: 'pk_med_r2', kind: 'medkit', label: 'Шприц с морфином', x: -7.2, y: 0.35, z: -30.5, amount: 1 },
    ],
    notes: [
      {
        id: 'note_ratusha',
        title: 'Дневник ночного сторожа',
        location: 'Витебская ратуша',
        x: 4.2,
        y: 1.2,
        z: 18.0,
        body: [
          'Я перестал смотреть на часы башни. Они встали на 03:14 — ровно как электронное табло на Лучёсе.',
          'На домофоне у северного перехода к Двине выбит этот же код: 0-3-1-4.',
          'Нужны Печать Трёх штыков и Ключ Ратуши. Берегись фигуры с фонарём вместо головы.',
        ],
      },
    ],
    enemies: [
      { id: 'r_e1', kind: 'stalker', x: -3.2, z: 12.0, patrolYaw: 0.3 },
      { id: 'r_e2', kind: 'lantern', x: 4.5, z: -12.0, patrolYaw: -0.4 },
      { id: 'r_e3', kind: 'crawler', x: -7.8, z: -20.5, patrolYaw: 0.2 },
      { id: 'r_e4', kind: 'stalker', x: 5.5, z: -30.0, patrolYaw: Math.PI },
      { id: 'r_e5', kind: 'crawler', x: -4.5, z: 26.0, patrolYaw: 0.6 },
    ],
  };
}

function createDvinaChapter(): ChapterDef {
  return {
    id: 'dvina',
    numberLabel: 'ГЛАВА IV',
    name: 'Слияние Двины и Витьбы',
    subtitle: 'Успенская горка · берег в конце ночи',
    fogHex: 0x0f1318,
    fogDensity: 0.022,
    skyTopHex: 0x05080b,
    skyHorizonHex: 0x1e242c,
    ambientIntensity: 0.58,
    spawn: { x: 0, z: 36, yaw: 0, pitch: 0.02 },
    exitBeacon: { ...DVINA_EXIT_BEACON },
    colliders: [
      { id: 'b_s', minX: -36, maxX: 36, minZ: 46, maxZ: 50, height: 10 },
      { id: 'b_n', minX: -36, maxX: 36, minZ: -55, maxZ: -52, height: 10 },
      { id: 'b_w', minX: -35, maxX: -31, minZ: -55, maxZ: 48, height: 10 },
      { id: 'b_e', minX: 31, maxX: 35, minZ: -55, maxZ: 48, height: 10 },

      // White historic riverfront building with dark slate roof on west terrace
      { id: 'dvi_house_w', minX: -27, maxX: -11, minZ: -12, maxZ: 12, height: 8, blocksSight: true },
      // Steep grassy Uspenskaya Gorka hill on east side
      { id: 'uspensky_hill', minX: 13, maxX: 33, minZ: -26, maxZ: 14, height: 16, blocksSight: true },
      // Embankment parapets narrowing toward the solitary river pier beacon
      { id: 'par_w', minX: -34, maxX: -8.5, minZ: -53, maxZ: -38, height: 1.4 },
      { id: 'par_e', minX: 8.5, maxX: 34, minZ: -53, maxZ: -38, height: 1.4 },
    ],
    doors: [],
    pickups: [
      { id: 'pk_ammo_d1', kind: 'ammo', label: 'Патроны 9мм (×8)', x: -5.5, y: 0.35, z: 22.0, amount: 8 },
      { id: 'pk_med_d1', kind: 'medkit', label: 'Шприц с морфином', x: 5.5, y: 0.35, z: 16.0, amount: 1 },
      { id: 'pk_bat_d1', kind: 'battery', label: 'Батарейка 1.5В', x: -3.2, y: 0.35, z: -2.0, amount: 60 },
      { id: 'pk_ammo_d2', kind: 'ammo', label: 'Патроны 9мм (×8)', x: 6.0, y: 0.35, z: -18.0, amount: 8 },
    ],
    notes: [],
    enemies: [
      { id: 'd_e1', kind: 'stalker', x: -4.5, z: 6.0, patrolYaw: 0 },
      { id: 'd_e2', kind: 'crawler', x: 5.2, z: -6.0, patrolYaw: Math.PI },
      { id: 'd_e3', kind: 'lantern', x: -3.0, z: -24.0, patrolYaw: 0 },
      { id: 'd_e4', kind: 'stalker', x: 3.5, z: -32.0, patrolYaw: -0.3 },
      { id: 'd_e5', kind: 'crawler', x: 0.0, z: -39.0, patrolYaw: Math.PI },
    ],
  };
}

export function createChapterMap(chapterId: ChapterId): ChapterDef {
  switch (chapterId) {
    case 'luchesa':
      return createLuchesaChapter();
    case 'tri_shtyka':
      return createTriShtykaChapter();
    case 'ratusha':
      return createRatushaChapter();
    case 'dvina':
      return createDvinaChapter();
  }
}

export function getChapterMeta(chapterId: ChapterId): { numberLabel: string; name: string; subtitle: string } {
  const c = createChapterMap(chapterId);
  return { numberLabel: c.numberLabel, name: c.name, subtitle: c.subtitle };
}

export function getAllDoorsForChecks(): DoorDef[] {
  return [
    ...createLuchesaChapter().doors,
    ...createRatushaChapter().doors,
  ];
}
